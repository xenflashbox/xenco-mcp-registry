# XencoLabs MCP Servers

Public npm packages for Model Context Protocol (MCP) servers.

## Available Packages

All packages are published under the `@xenflashbox` scope on GitHub Packages.

| Package | Description | Installation |
|---------|-------------|--------------|
| `@xenflashbox/memory-mcp` | Semantic memory and persistent storage | `npx @xenflashbox/memory-mcp` |
| `@xenflashbox/wordpress-mcp` | WordPress site management | `npx @xenflashbox/wordpress-mcp` |
| `@xenflashbox/orchestrator-hub-mcp` | Agent orchestration hub | `npx @xenflashbox/orchestrator-hub-mcp` |
| `@xenflashbox/seo-panel-mcp` | SEO optimization tools | `npx @xenflashbox/seo-panel-mcp` |
| `@xenflashbox/mautic-mcp` | Marketing automation | `npx @xenflashbox/mautic-mcp` |
| `@xenflashbox/supabase-admin-mcp` | Database administration | `npx @xenflashbox/supabase-admin-mcp` |
| `@xenflashbox/grok-mcp` | Grok AI integration | `npx @xenflashbox/grok-mcp` |
| `@xenflashbox/simple-test-mcp` | Test MCP server | `npx @xenflashbox/simple-test-mcp` |
| `@xenflashbox/wordpress-mcp-proxy` | WordPress proxy with auth | `npx @xenflashbox/wordpress-mcp-proxy` |

## Quick Start

### Using with Claude Desktop

Add to your Claude Desktop MCP configuration:

```json
{
  "mcpServers": {
    "memory": {
      "command": "npx",
      "args": ["-y", "@xenflashbox/memory-mcp"],
      "env": {
        "MCP_MEMORY_DB_PATH": "~/.mcp_memory/memories.db"
      }
    }
  }
}
```

### Direct Usage

```bash
# Install globally
npm install -g @xenflashbox/memory-mcp

# Or run directly with npx
npx @xenflashbox/memory-mcp
```

## Documentation

For detailed documentation on each MCP server, visit the individual package pages.

## License

MIT

## Author

XencoLabs - [xencolabs.com](https://xencolabs.com)