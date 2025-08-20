#!/usr/bin/env node
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * WordPress MCP Server - Fixed Authentication
 * Provides WordPress API functionality through Model Context Protocol
 */
const index_js_1 = require("@modelcontextprotocol/sdk/server/index.js");
const stdio_js_1 = require("@modelcontextprotocol/sdk/server/stdio.js");
const types_js_1 = require("@modelcontextprotocol/sdk/types.js");
// Import the generated WordPress client
const index_js_2 = __importDefault(require("./generated-server/src/index.js"));
/**
 * Server information
 */
const SERVER_INFO = {
    name: 'wordpress-mcp-server',
    version: '1.0.0',
    description: 'WordPress API integration for Model Context Protocol',
};
/**
 * WordPress client instance
 */
let wpClient;
/**
 * Initialize WordPress client with authentication
 */
function initializeWordPressClient(apiKey, baseUrl, username, password) {
    const options = {
        baseURL: baseUrl || undefined,
        apiKey: apiKey || undefined,
        username: username || undefined,
        password: password || undefined,
    };
    
    // Remove undefined values
    Object.keys(options).forEach(key => {
        if (options[key] === undefined) {
            delete options[key];
        }
    });
    
    console.error('[WordPress MCP] Initializing client with options:', {
        baseURL: options.baseURL ? '✓' : '✗',
        apiKey: options.apiKey ? '✓' : '✗',
        username: options.username ? '✓' : '✗',
        password: options.password ? '✓ (hidden)' : '✗',
    });
    
    wpClient = new index_js_2.default(options);
}
/**
 * MCP Tools Definition - FIXED with proper JSON Schema
 * Each tool corresponds to WordPress API functionality
 */
const TOOLS = [
    // Posts Management
    {
        name: 'wp_posts_list',
        description: 'List WordPress posts with optional filtering and pagination',
        inputSchema: {
            type: 'object',
            properties: {
                page: { type: 'number', description: 'Page number for pagination' },
                per_page: { type: 'number', description: 'Number of posts per page (max 100)' },
                search: { type: 'string', description: 'Search term to filter posts' },
                status: { type: 'string', enum: ['publish', 'draft', 'private', 'pending'], description: 'Post status filter' },
                categories: { type: 'string', description: 'Comma-separated category IDs' },
                tags: { type: 'string', description: 'Comma-separated tag IDs' },
                author: { type: 'number', description: 'Author ID filter' },
                orderby: { type: 'string', enum: ['date', 'title', 'modified', 'menu_order'], description: 'Sort posts by field' },
                order: { type: 'string', enum: ['asc', 'desc'], description: 'Sort direction' },
            },
        },
    },
    {
        name: 'wp_posts_get',
        description: 'Get a specific WordPress post by ID',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'number', description: 'Post ID' },
                context: { type: 'string', enum: ['view', 'edit'], description: 'Request context' },
            },
            required: ['id'],
        },
    },
    {
        name: 'wp_posts_create',
        description: 'Create a new WordPress post',
        inputSchema: {
            type: 'object',
            properties: {
                title: { type: 'string', description: 'Post title' },
                content: { type: 'string', description: 'Post content/body' },
                excerpt: { type: 'string', description: 'Post excerpt' },
                status: { type: 'string', enum: ['publish', 'draft', 'private', 'pending'], description: 'Post status' },
                categories: { type: 'array', items: { type: 'number' }, description: 'Category IDs array' },
                tags: { type: 'array', items: { type: 'number' }, description: 'Tag IDs array' },
                featured_media: { type: 'number', description: 'Featured image media ID' },
                slug: { type: 'string', description: 'Post slug/permalink' },
                author: { type: 'number', description: 'Author user ID' },
                date: { type: 'string', format: 'date-time', description: 'Post publication date' },
                meta: { type: 'object', description: 'Post meta fields' },
            },
            required: ['title'],
        },
    },
    {
        name: 'wp_posts_update',
        description: 'Update an existing WordPress post',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'number', description: 'Post ID to update' },
                title: { type: 'string', description: 'Post title' },
                content: { type: 'string', description: 'Post content/body' },
                excerpt: { type: 'string', description: 'Post excerpt' },
                status: { type: 'string', enum: ['publish', 'draft', 'private', 'pending'], description: 'Post status' },
                categories: { type: 'array', items: { type: 'number' }, description: 'Category IDs array' },
                tags: { type: 'array', items: { type: 'number' }, description: 'Tag IDs array' },
                featured_media: { type: 'number', description: 'Featured image media ID' },
                slug: { type: 'string', description: 'Post slug/permalink' },
                author: { type: 'number', description: 'Author user ID' },
                date: { type: 'string', format: 'date-time', description: 'Post publication date' },
                meta: { type: 'object', description: 'Post meta fields' },
            },
            required: ['id'],
        },
    },
    {
        name: 'wp_posts_delete',
        description: 'Delete a WordPress post (move to trash or force delete)',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'number', description: 'Post ID to delete' },
                force: { type: 'boolean', description: 'Whether to bypass trash and force delete' },
            },
            required: ['id'],
        },
    },
    // Pages Management
    {
        name: 'wp_pages_list',
        description: 'List WordPress pages with optional filtering and pagination',
        inputSchema: {
            type: 'object',
            properties: {
                page: { type: 'number', description: 'Page number for pagination' },
                per_page: { type: 'number', description: 'Number of pages per page (max 100)' },
                search: { type: 'string', description: 'Search term to filter pages' },
                status: { type: 'string', enum: ['publish', 'draft', 'private', 'pending'], description: 'Page status filter' },
                parent: { type: 'number', description: 'Parent page ID filter' },
                menu_order: { type: 'number', description: 'Menu order filter' },
                orderby: { type: 'string', enum: ['date', 'title', 'modified', 'menu_order'], description: 'Sort pages by field' },
                order: { type: 'string', enum: ['asc', 'desc'], description: 'Sort direction' },
            },
        },
    },
    {
        name: 'wp_pages_get',
        description: 'Get a specific WordPress page by ID',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'number', description: 'Page ID' },
                context: { type: 'string', enum: ['view', 'edit'], description: 'Request context' },
            },
            required: ['id'],
        },
    },
    {
        name: 'wp_pages_create',
        description: 'Create a new WordPress page',
        inputSchema: {
            type: 'object',
            properties: {
                title: { type: 'string', description: 'Page title' },
                content: { type: 'string', description: 'Page content/body' },
                excerpt: { type: 'string', description: 'Page excerpt' },
                status: { type: 'string', enum: ['publish', 'draft', 'private', 'pending'], description: 'Page status' },
                parent: { type: 'number', description: 'Parent page ID' },
                menu_order: { type: 'number', description: 'Menu order' },
                featured_media: { type: 'number', description: 'Featured image media ID' },
                slug: { type: 'string', description: 'Page slug/permalink' },
                author: { type: 'number', description: 'Author user ID' },
                template: { type: 'string', description: 'Page template' },
                meta: { type: 'object', description: 'Page meta fields' },
            },
            required: ['title'],
        },
    },
    // Users Management  
    {
        name: 'wp_users_list',
        description: 'List WordPress users with optional filtering',
        inputSchema: {
            type: 'object',
            properties: {
                page: { type: 'number', description: 'Page number for pagination' },
                per_page: { type: 'number', description: 'Number of users per page (max 100)' },
                search: { type: 'string', description: 'Search term to filter users' },
                roles: { type: 'string', description: 'Comma-separated user roles' },
                orderby: { type: 'string', enum: ['id', 'name', 'registered_date'], description: 'Sort users by field' },
                order: { type: 'string', enum: ['asc', 'desc'], description: 'Sort direction' },
            },
        },
    },
    {
        name: 'wp_users_get',
        description: 'Get a specific WordPress user by ID',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'number', description: 'User ID' },
                context: { type: 'string', enum: ['view', 'edit'], description: 'Request context' },
            },
            required: ['id'],
        },
    },
    {
        name: 'wp_users_me',
        description: 'Get current authenticated user information',
        inputSchema: {
            type: 'object',
            properties: {
                context: { type: 'string', enum: ['view', 'edit'], description: 'Request context' },
            },
        },
    },
    // Media Management
    {
        name: 'wp_media_list',
        description: 'List WordPress media files with optional filtering',
        inputSchema: {
            type: 'object',
            properties: {
                page: { type: 'number', description: 'Page number for pagination' },
                per_page: { type: 'number', description: 'Number of media items per page (max 100)' },
                search: { type: 'string', description: 'Search term to filter media' },
                media_type: { type: 'string', enum: ['image', 'video', 'audio', 'application'], description: 'Media type filter' },
                mime_type: { type: 'string', description: 'MIME type filter' },
                parent: { type: 'number', description: 'Parent post ID filter' },
                orderby: { type: 'string', enum: ['date', 'title', 'modified'], description: 'Sort media by field' },
                order: { type: 'string', enum: ['asc', 'desc'], description: 'Sort direction' },
            },
        },
    },
    {
        name: 'wp_media_get',
        description: 'Get a specific WordPress media item by ID',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'number', description: 'Media ID' },
                context: { type: 'string', enum: ['view', 'edit'], description: 'Request context' },
            },
            required: ['id'],
        },
    },
    // Categories and Tags
    {
        name: 'wp_categories_list',
        description: 'List WordPress categories',
        inputSchema: {
            type: 'object',
            properties: {
                page: { type: 'number', description: 'Page number for pagination' },
                per_page: { type: 'number', description: 'Number of categories per page (max 100)' },
                search: { type: 'string', description: 'Search term to filter categories' },
                parent: { type: 'number', description: 'Parent category ID filter' },
                orderby: { type: 'string', enum: ['id', 'count', 'name', 'slug'], description: 'Sort categories by field' },
                order: { type: 'string', enum: ['asc', 'desc'], description: 'Sort direction' },
            },
        },
    },
    {
        name: 'wp_tags_list',
        description: 'List WordPress tags',
        inputSchema: {
            type: 'object',
            properties: {
                page: { type: 'number', description: 'Page number for pagination' },
                per_page: { type: 'number', description: 'Number of tags per page (max 100)' },
                search: { type: 'string', description: 'Search term to filter tags' },
                orderby: { type: 'string', enum: ['id', 'count', 'name', 'slug'], description: 'Sort tags by field' },
                order: { type: 'string', enum: ['asc', 'desc'], description: 'Sort direction' },
            },
        },
    },
    // WooCommerce Integration (if available)
    {
        name: 'wc_products_list',
        description: 'List WooCommerce products with optional filtering',
        inputSchema: {
            type: 'object',
            properties: {
                page: { type: 'number', description: 'Page number for pagination' },
                per_page: { type: 'number', description: 'Number of products per page (max 100)' },
                search: { type: 'string', description: 'Search term to filter products' },
                status: { type: 'string', enum: ['any', 'draft', 'pending', 'private', 'publish'], description: 'Product status' },
                type: { type: 'string', enum: ['simple', 'grouped', 'external', 'variable'], description: 'Product type' },
                category: { type: 'string', description: 'Product category ID' },
                tag: { type: 'string', description: 'Product tag ID' },
                featured: { type: 'boolean', description: 'Filter by featured products' },
                on_sale: { type: 'boolean', description: 'Filter by products on sale' },
                min_price: { type: 'string', description: 'Minimum price filter' },
                max_price: { type: 'string', description: 'Maximum price filter' },
                stock_status: { type: 'string', enum: ['instock', 'outofstock'], description: 'Stock status filter' },
                orderby: { type: 'string', enum: ['date', 'id', 'title', 'slug', 'price', 'popularity', 'rating'], description: 'Sort products by field' },
                order: { type: 'string', enum: ['asc', 'desc'], description: 'Sort direction' },
            },
        },
    },
    {
        name: 'wc_products_get',
        description: 'Get a specific WooCommerce product by ID',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'number', description: 'Product ID' },
            },
            required: ['id'],
        },
    },
    // WordPress Settings
    {
        name: 'wp_settings_get',
        description: 'Get WordPress site settings and configuration',
        inputSchema: {
            type: 'object',
            properties: {},
        },
    },
];
/**
 * Handle tool execution
 */
async function handleToolCall(name, args) {
    if (!wpClient) {
        throw new types_js_1.McpError(types_js_1.ErrorCode.InternalError, 'WordPress client not initialized. Please ensure proper authentication is configured.');
    }
    try {
        switch (name) {
            // Posts
            case 'wp_posts_list':
                return await wpClient.wp.v2.posts.list(args);
            case 'wp_posts_get':
                return await wpClient.wp.v2.posts.retrieve(args.id, args);
            case 'wp_posts_create':
                return await wpClient.wp.v2.posts.create(args);
            case 'wp_posts_update':
                const { id: updateId, ...updateData } = args;
                return await wpClient.wp.v2.posts.update(updateId, updateData);
            case 'wp_posts_delete':
                const { id: deleteId, force } = args;
                return await wpClient.wp.v2.posts.delete(deleteId, { force });
            // Pages
            case 'wp_pages_list':
                return await wpClient.wp.v2.pages.list(args);
            case 'wp_pages_get':
                return await wpClient.wp.v2.pages.retrieve(args.id, args);
            case 'wp_pages_create':
                return await wpClient.wp.v2.pages.create(args);
            // Users
            case 'wp_users_list':
                return await wpClient.wp.v2.users.list(args);
            case 'wp_users_get':
                return await wpClient.wp.v2.users.retrieve(args.id, args);
            case 'wp_users_me':
                return await wpClient.wp.v2.users.me.list(args);
            // Media
            case 'wp_media_list':
                return await wpClient.wp.v2.media.list(args);
            case 'wp_media_get':
                return await wpClient.wp.v2.media.retrieve(args.id, args);
            // Categories and Tags
            case 'wp_categories_list':
                return await wpClient.wp.v2.categories.list(args);
            case 'wp_tags_list':
                return await wpClient.wp.v2.tags.list(args);
            // WooCommerce
            case 'wc_products_list':
                return await wpClient.wc.v3.products.list(args);
            case 'wc_products_get':
                return await wpClient.wc.v3.products.retrieve(args.id);
            // Settings
            case 'wp_settings_get':
                return await wpClient.wp.v2.settings.list();
            default:
                throw new types_js_1.McpError(types_js_1.ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
        }
    }
    catch (error) {
        console.error('[WordPress MCP] Tool error:', error);
        
        // Handle WordPress API errors
        if (error.status) {
            const errorMessage = error.message || error.error || 'WordPress API error';
            const errorCode = error.status >= 500 ? types_js_1.ErrorCode.InternalError : types_js_1.ErrorCode.InvalidRequest;
            throw new types_js_1.McpError(errorCode, `WordPress API Error (${error.status}): ${errorMessage}`);
        }
        // Handle network errors
        if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
            throw new types_js_1.McpError(types_js_1.ErrorCode.InternalError, `Cannot connect to WordPress site: ${error.message}`);
        }
        // Handle authentication errors
        if (error.message?.includes('authentication') || error.message?.includes('unauthorized')) {
            throw new types_js_1.McpError(types_js_1.ErrorCode.InvalidRequest, `Authentication failed: ${error.message}`);
        }
        // Generic error handling
        throw new types_js_1.McpError(types_js_1.ErrorCode.InternalError, error.message || 'Unknown error occurred');
    }
}
/**
 * Main server setup and execution
 */
async function main() {
    // Initialize WordPress client
    const apiKey = process.env.WORDPRESS_API_KEY;
    const baseUrl = process.env.WORDPRESS_BASE_URL;
    const username = process.env.WORDPRESS_USERNAME;
    const password = process.env.WORDPRESS_PASSWORD;
    
    console.error('[WordPress MCP] Environment variables:');
    console.error(`  WORDPRESS_BASE_URL: ${baseUrl || 'not set'}`);
    console.error(`  WORDPRESS_USERNAME: ${username || 'not set'}`);
    console.error(`  WORDPRESS_PASSWORD: ${password ? '***' : 'not set'}`);
    console.error(`  WORDPRESS_API_KEY: ${apiKey ? '***' : 'not set'}`);
    
    if (!apiKey && !(username && password)) {
        console.error('WordPress authentication required. Set WORDPRESS_API_KEY or WORDPRESS_USERNAME + WORDPRESS_PASSWORD');
        // Don't exit in stdio mode
        if (process.stdin.isTTY) {
            process.exit(1);
        }
    }
    
    initializeWordPressClient(apiKey, baseUrl, username, password);
    
    // Create MCP server
    const server = new index_js_1.Server(SERVER_INFO, {
        capabilities: {
            tools: {},
        },
    });
    // Handle list tools request
    server.setRequestHandler(types_js_1.ListToolsRequestSchema, async () => {
        return {
            tools: TOOLS,
        };
    });
    // Handle tool call request
    server.setRequestHandler(types_js_1.CallToolRequestSchema, async (request) => {
        const { name, arguments: args } = request.params;
        try {
            const result = await handleToolCall(name, args || {});
            return {
                content: [
                    {
                        type: 'text',
                        text: JSON.stringify(result, null, 2),
                    },
                ],
            };
        }
        catch (error) {
            if (error instanceof types_js_1.McpError) {
                throw error;
            }
            throw new types_js_1.McpError(types_js_1.ErrorCode.InternalError, `Tool execution failed: ${error instanceof Error ? error.message : String(error)}`);
        }
    });
    // Start server
    const transport = new stdio_js_1.StdioServerTransport();
    await server.connect(transport);
    console.error('WordPress MCP Server started successfully');
    console.error(`Server: ${SERVER_INFO.name} v${SERVER_INFO.version}`);
    console.error(`Tools available: ${TOOLS.length}`);
    console.error('Ready to handle requests...');
}
// Error handling
process.on('uncaughtException', (error) => {
    console.error('Uncaught exception:', error);
    process.exit(1);
});
process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled rejection at:', promise, 'reason:', reason);
    process.exit(1);
});
// Start the server
if (require.main === module) {
    main().catch((error) => {
        console.error('Server failed to start:', error);
        process.exit(1);
    });
}
exports.default = main;
//# sourceMappingURL=server.js.map