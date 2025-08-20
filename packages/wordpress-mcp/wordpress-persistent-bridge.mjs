#!/usr/bin/env node

import express from 'express';
import { spawn } from 'child_process';
import cors from 'cors';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 7780;

// Enable CORS for all origins
app.use(cors());
app.use(express.json());

// Single persistent MCP process
let mcpProcess = null;
let isInitialized = false;
let messageQueue = [];
let activeConnections = new Set();

// Initialize MCP process
function initializeMCP() {
  if (mcpProcess) return;
  
  console.log('Starting persistent WordPress MCP process...');
  
  mcpProcess = spawn('docker', ['exec', '-i', 'wordpress-mcp-server-test', 'node', 'dist/server.js'], {
      env: {
        ...process.env,
        WORDPRESS_BASE_URL: process.env.WORDPRESS_BASE_URL || 'https://blogcraft.blog/wp-json',
        WORDPRESS_USERNAME: process.env.WORDPRESS_USERNAME || 'xencolabs',
        WORDPRESS_PASSWORD: process.env.WORDPRESS_PASSWORD || 'nE9A 1bSx WUKN UXEN 8g3W V3fR'
      },
      stdio: ['pipe', 'pipe', 'pipe']
    });

    let buffer = '';

    // Handle stdout
    mcpProcess.stdout.on('data', (data) => {
      buffer += data.toString();
      
      // Try to parse complete JSON messages
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      
      for (const line of lines) {
        if (line.trim()) {
          try {
            const message = JSON.parse(line);
            console.log('MCP message:', message.method || message.id);
            
            // Broadcast to all connected clients
            for (const res of activeConnections) {
              res.write(`data: ${JSON.stringify(message)}\n\n`);
            }
            
            // Mark as initialized when we get the first response
            if (!isInitialized && message.id === 'init') {
              isInitialized = true;
              processMessageQueue();
            }
          } catch (e) {
            console.error('Failed to parse MCP output:', line);
          }
        }
      }
    });

    mcpProcess.stderr.on('data', (data) => {
      console.error('MCP stderr:', data.toString());
    });

    mcpProcess.on('close', (code) => {
      console.log(`MCP process exited with code ${code}`);
      mcpProcess = null;
      isInitialized = false;
      // Restart after a delay
      setTimeout(initializeMCP, 5000);
    });

    // Send initialization
    const initMessage = {
      jsonrpc: '2.0',
      method: 'initialize',
      params: {
        protocolVersion: '1.0.0',
        capabilities: {},
        clientInfo: {
          name: 'wordpress-sse-bridge',
          version: '1.0.0'
        }
      },
      id: 'init'
    };
    
    mcpProcess.stdin.write(JSON.stringify(initMessage) + '\n');
}

// Process queued messages
function processMessageQueue() {
  while (messageQueue.length > 0 && isInitialized) {
    const msg = messageQueue.shift();
    mcpProcess.stdin.write(JSON.stringify(msg) + '\n');
  }
}

// SSE endpoint
app.get('/sse', (req, res) => {
  // Set SSE headers
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no'
  });

  console.log('SSE connection established');
  activeConnections.add(res);

  // Initialize MCP if needed
  if (!mcpProcess) {
    initializeMCP();
  }

  // Send MCP initialization response immediately
  const initResponse = {
    jsonrpc: '2.0',
    id: 'init',
    result: {
      protocolVersion: '1.0.0',
      capabilities: {
        tools: {},
        resources: {},
        prompts: {}
      },
      serverInfo: {
        name: 'wordpress-mcp-server',
        version: '1.0.0'
      }
    }
  };
  res.write(`data: ${JSON.stringify(initResponse)}\n\n`);

  // Handle client disconnect
  req.on('close', () => {
    console.log('Client disconnected');
    activeConnections.delete(res);
  });

  // Keep connection alive
  const keepAlive = setInterval(() => {
    res.write(':keepalive\n\n');
  }, 30000);

  req.on('close', () => {
    clearInterval(keepAlive);
  });
});

// POST endpoint for sending messages to MCP
app.post('/sse', async (req, res) => {
  const { method, params, id, jsonrpc } = req.body;
  const message = { jsonrpc: jsonrpc || '2.0', method, params, id };
  
  console.log('Forwarding to MCP:', method);
  
  if (isInitialized && mcpProcess) {
    mcpProcess.stdin.write(JSON.stringify(message) + '\n');
  } else {
    // Queue message if not initialized
    messageQueue.push(message);
    if (!mcpProcess) {
      initializeMCP();
    }
  }
  
  res.json({ success: true });
});

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'wordpress-mcp-persistent-bridge',
    connections: activeConnections.size,
    mcpRunning: !!mcpProcess,
    initialized: isInitialized,
    env: {
      wordpress_url: process.env.WORDPRESS_BASE_URL ? 'configured' : 'not configured'
    }
  });
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    service: 'WordPress MCP Persistent Bridge',
    version: '1.0.0',
    endpoints: {
      sse: '/sse',
      health: '/health'
    },
    instructions: 'Use mcp-remote client to connect'
  });
});

app.listen(PORT, () => {
  console.log(`WordPress MCP Persistent Bridge listening on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  
  // Initialize MCP process on startup
  initializeMCP();
});