#!/usr/bin/env node

/**
 * WordPress MCP Proxy Service
 * Manages multiple WordPress sites for BlogCraft without hardcoding credentials
 */

const express = require('express');
const { createClient } = require('@supabase/supabase-js');
const { spawn } = require('child_process');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const winston = require('winston');

// Configure logging
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: '/app/logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: '/app/logs/combined.log' }),
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    })
  ]
});

class MCPClientManager {
  constructor() {
    this.clients = new Map(); // siteId -> { client, process, lastUsed }
    this.timeout = 5 * 60 * 1000; // 5 minutes
    
    // Cleanup interval
    setInterval(() => this.cleanup(), 60000); // Check every minute
  }

  async getClient(siteId, credentials) {
    const key = `site_${siteId}`;
    
    // Check existing client
    if (this.clients.has(key)) {
      const client = this.clients.get(key);
      client.lastUsed = Date.now();
      return client;
    }

    // Create new client
    logger.info(`Creating new MCP client for site ${siteId}`);
    const client = await this.createClient(credentials);
    
    this.clients.set(key, {
      ...client,
      siteId,
      lastUsed: Date.now()
    });

    return this.clients.get(key);
  }

  async createClient(credentials) {
    const sessionId = uuidv4();
    
    // Spawn MCP server process
    const mcpProcess = spawn('node', [
      '/home/xen/docker/appdata/blogcraft-mcp/wordpress-mcp-new-generated/dist/server.js'
    ], {
      env: {
        ...process.env,
        WORDPRESS_BASE_URL: credentials.baseUrl,
        WORDPRESS_USERNAME: credentials.username,
        WORDPRESS_PASSWORD: credentials.password,
        MCP_SESSION_ID: sessionId
      },
      stdio: ['pipe', 'pipe', 'pipe']
    });

    // Initialize communication
    const client = {
      process: mcpProcess,
      sessionId,
      initialized: false,
      requestId: 0,
      pendingRequests: new Map()
    };

    // Handle responses
    let buffer = '';
    mcpProcess.stdout.on('data', (data) => {
      buffer += data.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      
      for (const line of lines) {
        if (line.trim() && line.startsWith('{')) {
          try {
            const response = JSON.parse(line);
            this.handleResponse(client, response);
          } catch (e) {
            // Not JSON, ignore
          }
        }
      }
    });

    // Handle errors
    mcpProcess.stderr.on('data', (data) => {
      const output = data.toString();
      if (!output.includes('Ready to handle requests')) {
        logger.error(`MCP Process ${sessionId}: ${output.trim()}`);
      }
    });

    // Initialize the MCP connection
    await this.initializeMCP(client);
    
    return client;
  }

  async initializeMCP(client) {
    const initRequest = {
      jsonrpc: '2.0',
      method: 'initialize',
      params: {
        protocolVersion: '0.1.0',
        capabilities: {},
        clientInfo: {
          name: 'wordpress-mcp-proxy',
          version: '1.0.0'
        }
      },
      id: client.requestId++
    };

    return new Promise((resolve, reject) => {
      client.pendingRequests.set(initRequest.id, { resolve, reject });
      client.process.stdin.write(JSON.stringify(initRequest) + '\n');
      
      // Set timeout
      setTimeout(() => {
        if (client.pendingRequests.has(initRequest.id)) {
          client.pendingRequests.delete(initRequest.id);
          reject(new Error('MCP initialization timeout'));
        }
      }, 5000);
    });
  }

  handleResponse(client, response) {
    if (response.id !== undefined && client.pendingRequests.has(response.id)) {
      const { resolve, reject } = client.pendingRequests.get(response.id);
      client.pendingRequests.delete(response.id);
      
      if (response.error) {
        reject(new Error(response.error.message));
      } else {
        resolve(response.result);
      }
    }
  }

  async executeTool(client, tool, args) {
    const request = {
      jsonrpc: '2.0',
      method: 'tools/call',
      params: {
        name: tool,
        arguments: args
      },
      id: client.requestId++
    };

    return new Promise((resolve, reject) => {
      client.pendingRequests.set(request.id, { resolve, reject });
      client.process.stdin.write(JSON.stringify(request) + '\n');
      
      // Set timeout
      setTimeout(() => {
        if (client.pendingRequests.has(request.id)) {
          client.pendingRequests.delete(request.id);
          reject(new Error('Tool execution timeout'));
        }
      }, 30000); // 30 second timeout
    });
  }

  cleanup() {
    const now = Date.now();
    for (const [key, client] of this.clients.entries()) {
      if (now - client.lastUsed > this.timeout) {
        logger.info(`Cleaning up MCP client for site ${client.siteId}`);
        client.process.kill();
        this.clients.delete(key);
      }
    }
  }

  async closeAll() {
    for (const [key, client] of this.clients.entries()) {
      client.process.kill();
    }
    this.clients.clear();
  }
}

class WordPressMCPProxy {
  constructor() {
    this.supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_KEY
    );
    this.clientManager = new MCPClientManager();
    this.app = express();
    this.setupRoutes();
  }

  setupRoutes() {
    // Security middleware
    this.app.use(helmet());
    this.app.use(cors({
      origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
      credentials: true
    }));
    
    // Rate limiting
    const limiter = rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 100, // limit each IP to 100 requests per windowMs
      message: 'Too many requests from this IP'
    });
    this.app.use(limiter);
    
    this.app.use(express.json());
    
    // General health check (no auth required)
    this.app.get('/health', (req, res) => {
      res.json({ 
        status: 'healthy',
        service: 'wordpress-mcp-proxy',
        activeClients: this.clientManager.clients.size,
        timestamp: new Date().toISOString()
      });
    });
    
    // Middleware for authentication (skip for health endpoint)
    this.app.use(async (req, res, next) => {
      // Skip authentication for health endpoint
      if (req.path === '/health') {
        return next();
      }
      const token = req.headers.authorization?.replace('Bearer ', '');
      if (!token) {
        return res.status(401).json({ error: 'No authorization token' });
      }

      try {
        // Verify BlogCraft token
        const { data: user, error } = await this.supabase.auth.getUser(token);
        if (error) throw error;
        
        req.user = user.user;
        next();
      } catch (error) {
        res.status(401).json({ error: 'Invalid token' });
      }
    });

    // Execute MCP tool
    this.app.post('/api/mcp/execute', async (req, res) => {
      try {
        const { siteId, tool, args } = req.body;
        
        // Validate user has access to site
        if (!await this.userCanAccessSite(req.user.id, siteId)) {
          return res.status(403).json({ error: 'Access denied to site' });
        }

        // Get site credentials
        const credentials = await this.getSiteCredentials(siteId);
        if (!credentials) {
          return res.status(404).json({ error: 'Site not found' });
        }

        // Get or create MCP client
        const client = await this.clientManager.getClient(siteId, credentials);
        
        // Execute tool
        const result = await this.clientManager.executeTool(client, tool, args);
        
        // Log operation
        await this.logOperation(req.user.id, siteId, tool, true);
        
        res.json({ success: true, result });
      } catch (error) {
        logger.error('MCP tool execution failed', { 
          siteId: req.body.siteId, 
          tool: req.body.tool, 
          error: error.message,
          userId: req.user?.id 
        });
        
        // Log failed operation
        if (req.body.siteId) {
          await this.logOperation(req.user.id, req.body.siteId, req.body.tool, false, error.message);
        }
        
        res.status(500).json({ error: error.message });
      }
    });

    // Batch operations
    this.app.post('/api/mcp/batch', async (req, res) => {
      try {
        const { siteId, operations } = req.body;
        
        if (!await this.userCanAccessSite(req.user.id, siteId)) {
          return res.status(403).json({ error: 'Access denied to site' });
        }

        const credentials = await this.getSiteCredentials(siteId);
        if (!credentials) {
          return res.status(404).json({ error: 'Site not found' });
        }

        const client = await this.clientManager.getClient(siteId, credentials);
        const results = [];

        for (const op of operations) {
          try {
            const result = await this.clientManager.executeTool(client, op.tool, op.args);
            results.push({ success: true, result });
          } catch (error) {
            results.push({ success: false, error: error.message });
          }
        }

        res.json({ success: true, results });
      } catch (error) {
        logger.error('MCP batch operation failed', { 
          siteId: req.body.siteId, 
          error: error.message,
          userId: req.user?.id 
        });
        res.status(500).json({ error: error.message });
      }
    });

    // Health check
    this.app.get('/api/mcp/sites/:siteId/health', async (req, res) => {
      try {
        const { siteId } = req.params;
        
        if (!await this.userCanAccessSite(req.user.id, siteId)) {
          return res.status(403).json({ error: 'Access denied to site' });
        }

        const credentials = await this.getSiteCredentials(siteId);
        if (!credentials) {
          return res.status(404).json({ error: 'Site not found' });
        }

        const client = await this.clientManager.getClient(siteId, credentials);
        
        // Try to get current user to test connection
        const result = await this.clientManager.executeTool(client, 'wp_users_me', {});
        
        res.json({ 
          success: true, 
          connected: true,
          site: {
            id: siteId,
            url: credentials.baseUrl,
            user: result.content?.[0]?.text ? JSON.parse(result.content[0].text).name : 'Unknown'
          }
        });
      } catch (error) {
        res.json({ 
          success: false, 
          connected: false,
          error: error.message 
        });
      }
    });

  }

  async getSiteCredentials(siteId) {
    const { data: site, error } = await this.supabase
      .from('blogcraft_sites')
      .select('*')
      .eq('id', siteId)
      .single();

    if (error || !site) {
      return null;
    }

    // Decrypt password if encrypted
    const password = site.encrypted_password 
      ? this.decryptPassword(site.encrypted_password)
      : site.app_password || site.password;

    return {
      baseUrl: site.wp_url + '/wp-json',
      username: site.username || site.wp_username,
      password: password
    };
  }

  decryptPassword(encryptedPassword) {
    // Simple decryption - in production use proper encryption
    const algorithm = 'aes-256-gcm';
    const key = Buffer.from(process.env.ENCRYPTION_KEY || 'default-key-change-in-production', 'hex');
    
    try {
      const parts = encryptedPassword.split(':');
      const iv = Buffer.from(parts[0], 'hex');
      const authTag = Buffer.from(parts[1], 'hex');
      const encrypted = parts[2];
      
      const decipher = crypto.createDecipheriv(algorithm, key, iv);
      decipher.setAuthTag(authTag);
      
      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      
      return decrypted;
    } catch (error) {
      console.error('[MCP Proxy] Decryption failed:', error);
      // Fallback to treating as plain text
      return encryptedPassword;
    }
  }

  async userCanAccessSite(userId, siteId) {
    // Check if user has access to the site
    const { data, error } = await this.supabase
      .from('blogcraft_sites')
      .select('id')
      .eq('id', siteId)
      .eq('user_id', userId)
      .single();

    return !error && data !== null;
  }

  async logOperation(userId, siteId, tool, success, error = null) {
    try {
      await this.supabase
        .from('blogcraft_mcp_logs')
        .insert({
          user_id: userId,
          site_id: siteId,
          tool: tool,
          success: success,
          error: error,
          timestamp: new Date().toISOString()
        });
    } catch (err) {
      logger.error('Failed to log operation to database', { error: err.message });
    }
  }

  start(port = 9096) {
    this.app.listen(port, () => {
      logger.info(`WordPress MCP Proxy Service started on port ${port}`);
      logger.info('Managing connections for multiple WordPress sites');
      logger.info('Ready to handle BlogCraft requests');
    });
  }
}

// Start the proxy service
if (require.main === module) {
  const proxy = new WordPressMCPProxy();
  proxy.start(process.env.PORT || 9096);
  
  // Graceful shutdown
  process.on('SIGTERM', async () => {
    logger.info('Shutting down MCP Proxy Service...');
    await proxy.clientManager.closeAll();
    process.exit(0);
  });
}

module.exports = WordPressMCPProxy;