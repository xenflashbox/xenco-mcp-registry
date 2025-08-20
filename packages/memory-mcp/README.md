# Memory MCP Server

A lightweight, SQLite-based memory storage and retrieval system for AI agents using the Model Context Protocol (MCP).

## Features

- **Persistent Memory Storage**: Store and retrieve memories with SQLite
- **Semantic Search**: Search memories by content
- **Tag-Based Organization**: Organize memories with tags
- **Time-Based Recall**: Natural language time queries ("yesterday", "last week")
- **Duplicate Detection**: Automatic content hashing prevents duplicates
- **Access Tracking**: Track how often memories are accessed
- **Backup System**: Create backups of your memory database

## Installation

### From npm Registry

```bash
npm install -g @xenco/memory-mcp
```

### From Source

```bash
git clone <repository>
cd memory-mcp-server
npm install
npm run build
npm link
```

## Configuration

### Claude Desktop

Add to your Claude Desktop configuration (`~/Library/Application Support/Claude/claude_desktop_config.json` on macOS):

```json
{
  "mcpServers": {
    "memory": {
      "command": "npx",
      "args": ["@xenco/memory-mcp"],
      "env": {
        "MCP_MEMORY_DB_PATH": "/path/to/memories.db",
        "MCP_MEMORY_BACKUPS_PATH": "/path/to/backups"
      }
    }
  }
}
```

### Environment Variables

- `MCP_MEMORY_DB_PATH`: Path to the SQLite database file (default: `~/.mcp-memory/memories.db`)
- `MCP_MEMORY_BACKUPS_PATH`: Directory for backups (default: `~/.mcp-memory/backups`)

## Available Tools

### store_memory
Store a new memory with optional tags and metadata.

```json
{
  "content": "Important meeting notes from today",
  "tags": ["meeting", "work"],
  "metadata": {
    "project": "BlogCraft",
    "attendees": ["Alice", "Bob"]
  }
}
```

### retrieve_memory
Search for memories by content.

```json
{
  "query": "meeting notes",
  "limit": 10
}
```

### recall_memory
Recall memories from a specific time period.

```json
{
  "when": "yesterday",
  "query": "project updates",
  "limit": 5
}
```

### search_by_tag
Find memories with specific tags.

```json
{
  "tags": ["meeting", "important"],
  "match_all": true,
  "limit": 10
}
```

### delete_memory
Delete a specific memory by ID.

```json
{
  "id": "memory-uuid-here"
}
```

### delete_by_tag
Delete all memories with a specific tag.

```json
{
  "tag": "temporary"
}
```

### list_tags
List all available tags with usage counts.

### check_database_health
Get database statistics and health information.

### backup_memories
Create a backup of the memory database.

```json
{
  "name": "backup-2025-08-06.db"
}
```

## Development

### Build
```bash
npm run build
```

### Test
```bash
npm test
```

### Run in Development
```bash
npm run dev
```

## License

Apache 2.0