# WordPress MCP Server

A complete **Model Context Protocol (MCP)** server for WordPress content management, built using the Stainless-generated TypeScript SDK and MCP protocol wrapper.

## Overview

This MCP server provides AI assistants (like Claude) with comprehensive access to WordPress functionality through a standardized protocol. It combines:

- **Stainless-generated SDK**: Type-safe WordPress REST API client generated from OpenAPI specification
- **MCP Protocol Wrapper**: Standards-compliant MCP server implementation
- **WordPress Integration**: Full support for posts, pages, users, media, categories, tags, and WooCommerce

## Features

### 🚀 Core WordPress Operations
- **Posts**: Create, read, update, delete, and list blog posts
- **Pages**: Manage static pages and hierarchical content
- **Users**: User management and authentication
- **Media**: Upload, manage, and organize media files
- **Categories & Tags**: Taxonomy management and organization

### 🛍️ WooCommerce Support
- **Products**: Complete product catalog management
- **Orders**: Order processing and management (coming soon)
- **Customers**: Customer data access (coming soon)

### 🔧 Advanced Features
- **Authentication**: JWT tokens and Application Passwords
- **Pagination**: Efficient handling of large datasets
- **Search & Filtering**: Advanced content discovery
- **Error Handling**: Comprehensive error reporting and recovery
- **Type Safety**: Full TypeScript support with generated types

## Installation

### Prerequisites
- Node.js 18.0.0 or higher
- WordPress site with REST API enabled
- WordPress authentication credentials (JWT token or Application Password)

### Install from NPM (when published)
```bash
npm install -g wordpress-mcp-server-complete
```

### Install from Source
```bash
git clone https://github.com/mcp-generator-platform/wordpress-mcp-server.git
cd wordpress-mcp-server/mcp-wrapper
npm install
npm run build
```

## Configuration

### Environment Variables

Create a `.env` file or set environment variables:

```bash
# WordPress Site Configuration
WORDPRESS_BASE_URL=https://your-site.com/wp-json

# Authentication Method 1: JWT Token (Recommended)
WORDPRESS_API_KEY=your-jwt-token-here

# Authentication Method 2: Application Password
WORDPRESS_USERNAME=your-username
WORDPRESS_PASSWORD=your-app-password

# Optional: Environment Selection
WORDPRESS_ENVIRONMENT=production  # or 'environment_1' for localhost:8080
```

### WordPress Setup

#### Option 1: JWT Authentication (Recommended)
1. Install JWT Authentication plugin in WordPress
2. Configure JWT secret in `wp-config.php`:
   ```php
   define('JWT_AUTH_SECRET_KEY', 'your-secret-key');
   ```
3. Generate JWT token via WordPress admin or API
4. Use token as `WORDPRESS_API_KEY`

#### Option 2: Application Passwords
1. Go to WordPress Admin → Users → Your Profile
2. Scroll to "Application Passwords" section
3. Create new application password
4. Use username and generated password in environment variables

## Usage

### With Claude Desktop

Add to your Claude Desktop MCP configuration:

```json
{
  "mcpServers": {
    "wordpress": {
      "command": "npx",
      "args": ["wordpress-mcp-server-complete"],
      "env": {
        "WORDPRESS_BASE_URL": "https://your-site.com/wp-json",
        "WORDPRESS_API_KEY": "your-jwt-token"
      }
    }
  }
}
```

### Command Line Usage

```bash
# Start the MCP server
wordpress-mcp-server

# Or run from source
npm run dev
```

### Example Interactions

Once connected to Claude, you can ask:

> "List the latest 5 blog posts on my WordPress site"

> "Create a new blog post titled 'AI and WordPress' with content about MCP servers"

> "Show me all draft pages that need review"

> "Upload this image and set it as featured image for post ID 123"

> "List all WooCommerce products that are currently on sale"

## Available Tools

### Content Management
- `wp_posts_list` - List posts with filtering and pagination
- `wp_posts_get` - Get specific post by ID
- `wp_posts_create` - Create new blog post
- `wp_posts_update` - Update existing post
- `wp_posts_delete` - Delete or trash post
- `wp_pages_list` - List pages
- `wp_pages_get` - Get specific page
- `wp_pages_create` - Create new page

### User Management
- `wp_users_list` - List WordPress users
- `wp_users_get` - Get specific user details
- `wp_users_me` - Get current user information

### Media Management
- `wp_media_list` - List media files
- `wp_media_get` - Get specific media item

### Taxonomy Management
- `wp_categories_list` - List post categories
- `wp_tags_list` - List post tags

### WooCommerce
- `wc_products_list` - List products with advanced filtering
- `wc_products_get` - Get specific product details

### Site Configuration
- `wp_settings_get` - Get WordPress site settings

## Tool Parameters

Each tool accepts various parameters for filtering, pagination, and customization. Example:

```javascript
// List published posts, 10 per page, search for "MCP"
wp_posts_list({
  page: 1,
  per_page: 10,
  search: "MCP",
  status: "publish",
  orderby: "date",
  order: "desc"
})
```

## Error Handling

The server provides comprehensive error handling:

- **Authentication Errors**: Clear messages for credential issues
- **Network Errors**: Connection and timeout handling
- **WordPress API Errors**: Detailed error responses from WordPress
- **Validation Errors**: Parameter validation and type checking

## Development

### Project Structure
```
mcp-wrapper/
├── server.ts          # Main MCP server implementation
├── package.json       # Dependencies and scripts
├── tsconfig.json      # TypeScript configuration
├── README.md          # This file
└── dist/              # Built JavaScript files
```

### Building
```bash
npm run build
```

### Testing
```bash
# Run tests
npm test

# Test MCP protocol integration
npm run test:mcp
```

### Development Mode
```bash
npm run dev
```

## Architecture

This MCP server follows a layered architecture:

1. **MCP Protocol Layer** (`server.ts`) - Handles MCP protocol communication
2. **WordPress SDK Layer** (`generated-server/`) - Stainless-generated TypeScript SDK
3. **WordPress REST API** - Official WordPress REST API endpoints

## Contributing

1. Fork the repository
2. Create feature branch: `git checkout -b feature/new-feature`
3. Make changes and add tests
4. Commit changes: `git commit -am 'Add new feature'`
5. Push to branch: `git push origin feature/new-feature`
6. Create Pull Request

## License

MIT License - see [LICENSE](LICENSE) file for details.

## Support

- **Issues**: [GitHub Issues](https://github.com/mcp-generator-platform/wordpress-mcp-server/issues)
- **Documentation**: [MCP Generator Platform Docs](https://docs.mcp-generator.com)
- **Community**: [Discord Community](https://discord.gg/mcp-generator)

## Related Projects

- [MCP Generator Platform](https://github.com/mcp-generator-platform/platform) - Generate MCP servers from any API
- [Model Context Protocol](https://github.com/modelcontextprotocol/protocol) - Official MCP specification
- [Stainless](https://www.stainless.com/) - SDK generation platform

---

**Generated by MCP Generator Platform** - Converting APIs into AI-ready MCP servers since 2025.