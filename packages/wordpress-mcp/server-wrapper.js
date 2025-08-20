#!/usr/bin/env node

// MCP Server Wrapper for WordPress
// This wrapper ensures environment variables are available and provides better error handling

console.error('[WordPress MCP] Starting server wrapper...');
console.error('[WordPress MCP] Environment check:');
console.error(`  WORDPRESS_BASE_URL: ${process.env.WORDPRESS_BASE_URL ? '✓ Set' : '✗ Missing'}`);
console.error(`  WORDPRESS_USERNAME: ${process.env.WORDPRESS_USERNAME ? '✓ Set' : '✗ Missing'}`);
console.error(`  WORDPRESS_PASSWORD: ${process.env.WORDPRESS_PASSWORD ? '✓ Set (hidden)' : '✗ Missing'}`);

// Check if running in MCP context (stdio transport)
const isStdio = !process.stdin.isTTY;
console.error(`[WordPress MCP] Running in ${isStdio ? 'MCP/stdio' : 'terminal'} mode`);

// Set defaults if not provided
if (!process.env.WORDPRESS_BASE_URL) {
    console.error('[WordPress MCP] Warning: WORDPRESS_BASE_URL not set');
}
if (!process.env.WORDPRESS_USERNAME) {
    console.error('[WordPress MCP] Warning: WORDPRESS_USERNAME not set');
}
if (!process.env.WORDPRESS_PASSWORD) {
    console.error('[WordPress MCP] Warning: WORDPRESS_PASSWORD not set');
}

// Load and run the actual server
try {
    console.error('[WordPress MCP] Loading server module...');
    require('./dist/server.js');
} catch (error) {
    console.error('[WordPress MCP] Fatal error:', error.message);
    console.error('[WordPress MCP] Stack trace:', error.stack);
    process.exit(1);
}