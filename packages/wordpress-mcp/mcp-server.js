#!/usr/bin/env node

/**
 * WordPress MCP Server Entry Point
 * This is the main entry point for the MCP server that handles stdio communication
 */

const path = require('path');

// Debug logging to stderr (won't interfere with stdio protocol)
const debug = (...args) => {
    if (process.env.DEBUG) {
        console.error('[WordPress MCP Debug]', ...args);
    }
};

debug('Starting WordPress MCP Server...');
debug('Working directory:', process.cwd());
debug('Script location:', __filename);

// Environment validation
const requiredEnvVars = {
    WORDPRESS_BASE_URL: process.env.WORDPRESS_BASE_URL,
    WORDPRESS_USERNAME: process.env.WORDPRESS_USERNAME,
    WORDPRESS_PASSWORD: process.env.WORDPRESS_PASSWORD
};

// Only exit if we're missing credentials and not in test mode
const missingVars = Object.entries(requiredEnvVars)
    .filter(([key, value]) => !value)
    .map(([key]) => key);

if (missingVars.length > 0 && !process.env.MCP_TEST_MODE) {
    console.error('WordPress authentication required. Missing:', missingVars.join(', '));
    console.error('Set WORDPRESS_API_KEY or WORDPRESS_USERNAME + WORDPRESS_PASSWORD');
    // Don't exit immediately in MCP mode - let the protocol handler deal with it
    if (!process.stdin.isTTY) {
        // We're in stdio mode, so start the server anyway but it will error on use
        debug('Running in stdio mode despite missing credentials - will error on tool use');
    } else {
        process.exit(1);
    }
}

// Load the fixed server
try {
    const serverPath = path.join(__dirname, 'dist', 'server.js');
    debug('Loading server from:', serverPath);
    
    // Load the server module
    const server = require(serverPath);
    
    // If the server exports a function, call it
    if (typeof server === 'function') {
        server();
    } else if (server.default && typeof server.default === 'function') {
        server.default();
    } else if (server.main && typeof server.main === 'function') {
        server.main();
    }
    // Otherwise, the server should have started itself on require
    
    debug('Server module loaded successfully');
} catch (error) {
    console.error('Failed to load WordPress MCP server:', error.message);
    console.error('Stack trace:', error.stack);
    
    // In MCP mode, we should stay running even if there's an error
    if (!process.stdin.isTTY) {
        // Start a minimal error server that responds to MCP protocol
        const { Server } = require('@modelcontextprotocol/sdk/server/index.js');
        const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
        
        const errorServer = new Server({
            name: 'wordpress-mcp-server-error',
            version: '1.0.0',
            description: 'WordPress MCP Server (Error State)'
        }, {
            capabilities: { tools: {} }
        });
        
        const transport = new StdioServerTransport();
        errorServer.connect(transport).then(() => {
            console.error('Started error state server');
        });
    } else {
        process.exit(1);
    }
}

// Keep the process alive
process.stdin.resume();