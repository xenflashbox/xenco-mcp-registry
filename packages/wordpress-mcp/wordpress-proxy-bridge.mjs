#!/usr/bin/env node

import express from 'express';
import cors from 'cors';
import fetch from 'node-fetch';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 7780;
const PROXY_URL = process.env.WORDPRESS_PROXY_URL || 'http://localhost:9096';

// Enable CORS for all origins
app.use(cors());
app.use(express.json());

// Active SSE connections
const activeConnections = new Set();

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

  // Send initial connection event
  res.write(`data: ${JSON.stringify({ type: 'connected', service: 'wordpress-proxy-bridge' })}\n\n`);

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

// POST endpoint for MCP requests
app.post('/sse', async (req, res) => {
  const { method, params, id, jsonrpc } = req.body;
  
  console.log('Forwarding MCP request:', method);
  
  try {
    // Forward to WordPress MCP proxy
    const response = await fetch(`${PROXY_URL}/mcp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        jsonrpc: jsonrpc || '2.0',
        method,
        params,
        id
      })
    });

    const result = await response.json();
    
    // Broadcast to all connected clients
    for (const connection of activeConnections) {
      connection.write(`data: ${JSON.stringify(result)}\n\n`);
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error('Error forwarding request:', error);
    res.status(500).json({ error: error.message });
  }
});

// Health check
app.get('/health', async (req, res) => {
  let proxyHealth = false;
  
  try {
    const response = await fetch(`${PROXY_URL}/health`);
    proxyHealth = response.ok;
  } catch (error) {
    console.error('Proxy health check failed:', error);
  }
  
  res.json({
    status: 'ok',
    service: 'wordpress-proxy-bridge',
    connections: activeConnections.size,
    proxyUrl: PROXY_URL,
    proxyHealthy: proxyHealth
  });
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    service: 'WordPress Proxy Bridge',
    version: '1.0.0',
    endpoints: {
      sse: '/sse',
      health: '/health'
    },
    proxyUrl: PROXY_URL,
    instructions: 'Use mcp-remote client to connect'
  });
});

app.listen(PORT, () => {
  console.log(`WordPress Proxy Bridge listening on port ${PORT}`);
  console.log(`Proxying to: ${PROXY_URL}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});