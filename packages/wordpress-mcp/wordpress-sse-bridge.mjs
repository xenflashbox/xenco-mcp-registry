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

// Store active MCP processes
const mcpProcesses = new Map();

// SSE endpoint
app.get('/sse', (req, res) => {
  const sessionId = req.headers['x-session-id'] || 'default';
  
  // Set SSE headers
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no'
  });

  console.log(`[${sessionId}] SSE connection established`);

  // Start MCP process if needed
  if (!mcpProcesses.has(sessionId)) {
    console.log(`[${sessionId}] Starting new WordPress MCP process...`);
    
    const mcpProcess = spawn('docker', ['exec', '-i', 'wordpress-mcp-sdk-server', 'node', 'dist/server.js'], {
      env: {
        ...process.env,
        WORDPRESS_BASE_URL: process.env.WORDPRESS_BASE_URL || 'https://blogcraft.blog/wp-json',
        WORDPRESS_USERNAME: process.env.WORDPRESS_USERNAME || 'xencolabs',
        WORDPRESS_PASSWORD: process.env.WORDPRESS_PASSWORD || 'nE9A 1bSx WUKN UXEN 8g3W V3fR'
      },
      stdio: ['pipe', 'pipe', 'pipe']
    });

    // Store process
    mcpProcesses.set(sessionId, {
      process: mcpProcess,
      response: res,
      buffer: ''
    });

    // Handle stdout
    mcpProcess.stdout.on('data', (data) => {
      const session = mcpProcesses.get(sessionId);
      if (!session) return;

      session.buffer += data.toString();
      
      // Try to parse complete JSON messages
      const lines = session.buffer.split('\n');
      session.buffer = lines.pop() || '';
      
      for (const line of lines) {
        if (line.trim()) {
          try {
            const message = JSON.parse(line);
            console.log(`[${sessionId}] Sending message:`, message.method || message.id);
            
            // Send as SSE
            res.write(`data: ${JSON.stringify(message)}\n\n`);
          } catch (e) {
            console.error(`[${sessionId}] Failed to parse MCP output:`, line);
          }
        }
      }
    });

    mcpProcess.stderr.on('data', (data) => {
      console.error(`[${sessionId}] MCP stderr:`, data.toString());
    });

    mcpProcess.on('close', (code) => {
      console.log(`[${sessionId}] MCP process exited with code ${code}`);
      mcpProcesses.delete(sessionId);
      res.end();
    });
  }

  // Handle client disconnect
  req.on('close', () => {
    console.log(`[${sessionId}] Client disconnected`);
    const session = mcpProcesses.get(sessionId);
    if (session) {
      session.process.kill();
      mcpProcesses.delete(sessionId);
    }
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
  const sessionId = req.headers['x-session-id'] || 'default';
  const session = mcpProcesses.get(sessionId);
  
  if (!session) {
    return res.status(400).json({
      error: 'No active session'
    });
  }

  const { method, params, id, jsonrpc } = req.body;
  const message = { jsonrpc: jsonrpc || '2.0', method, params, id };
  
  console.log(`[${sessionId}] Forwarding to MCP:`, method);
  
  // Send to MCP process
  session.process.stdin.write(JSON.stringify(message) + '\n');
  
  res.json({ success: true });
});

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'wordpress-mcp-sse-bridge',
    sessions: mcpProcesses.size,
    env: {
      wordpress_url: process.env.WORDPRESS_BASE_URL ? 'configured' : 'not configured'
    }
  });
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    service: 'WordPress MCP SSE Bridge',
    version: '1.0.0',
    endpoints: {
      sse: '/sse',
      health: '/health'
    },
    instructions: 'Use mcp-remote client to connect'
  });
});

app.listen(PORT, () => {
  console.log(`WordPress MCP SSE Bridge listening on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});