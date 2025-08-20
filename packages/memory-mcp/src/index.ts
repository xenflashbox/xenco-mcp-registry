#!/usr/bin/env node

import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { 
  CallToolRequestSchema,
  ErrorCode,
  ListToolsRequestSchema,
  McpError,
  Tool
} from "@modelcontextprotocol/sdk/types.js";
import Database from 'better-sqlite3';
import { createHash } from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import * as path from 'path';
import * as os from 'os';
import * as fs from 'fs';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Initialize the server
const server = new Server(
  {
    name: "memory-mcp",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Configuration
const MEMORY_DB_PATH = process.env.MCP_MEMORY_DB_PATH || 
  path.join(os.homedir(), '.mcp-memory', 'memories.db');
const BACKUPS_PATH = process.env.MCP_MEMORY_BACKUPS_PATH || 
  path.join(os.homedir(), '.mcp-memory', 'backups');

// Ensure directories exist
const ensureDirectories = () => {
  const dirs = [
    path.dirname(MEMORY_DB_PATH),
    BACKUPS_PATH
  ];
  
  dirs.forEach(dir => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });
};

// Initialize database
let db: Database.Database;

const initDatabase = () => {
  // Ensure directories exist before creating database
  ensureDirectories();
  
  // Create database with better error handling
  try {
    db = new Database(MEMORY_DB_PATH);
  } catch (error) {
    console.error("Failed to create database:", error);
    // Retry once after ensuring directory permissions
    fs.chmodSync(path.dirname(MEMORY_DB_PATH), 0o755);
    db = new Database(MEMORY_DB_PATH);
  }
  
  // Enable foreign keys
  db.pragma('foreign_keys = ON');
  
  // Create tables if they don't exist
  db.exec(`
    CREATE TABLE IF NOT EXISTS memories (
      id TEXT PRIMARY KEY,
      content TEXT NOT NULL,
      content_hash TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      accessed_at TEXT NOT NULL,
      access_count INTEGER DEFAULT 1,
      metadata TEXT,
      embedding TEXT
    );
    
    CREATE TABLE IF NOT EXISTS tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE
    );
    
    CREATE TABLE IF NOT EXISTS memory_tags (
      memory_id TEXT NOT NULL,
      tag_id INTEGER NOT NULL,
      PRIMARY KEY (memory_id, tag_id),
      FOREIGN KEY (memory_id) REFERENCES memories(id) ON DELETE CASCADE,
      FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
    );
    
    CREATE INDEX IF NOT EXISTS idx_memories_created_at ON memories(created_at);
    CREATE INDEX IF NOT EXISTS idx_memories_content_hash ON memories(content_hash);
    CREATE INDEX IF NOT EXISTS idx_tags_name ON tags(name);
  `);
};

// Helper functions
const hashContent = (content: string): string => {
  return createHash('sha256').update(content).digest('hex');
};

const parseTimestamp = (input: string): Date => {
  // Simple relative time parsing
  const now = new Date();
  const lowerInput = input.toLowerCase();
  
  if (lowerInput === 'now') return now;
  if (lowerInput === 'today') return new Date(now.setHours(0, 0, 0, 0));
  if (lowerInput === 'yesterday') {
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    return yesterday;
  }
  if (lowerInput === 'last week') {
    const lastWeek = new Date(now);
    lastWeek.setDate(lastWeek.getDate() - 7);
    return lastWeek;
  }
  if (lowerInput === 'last month') {
    const lastMonth = new Date(now);
    lastMonth.setMonth(lastMonth.getMonth() - 1);
    return lastMonth;
  }
  
  // Try to parse as date
  const parsed = new Date(input);
  if (!isNaN(parsed.getTime())) {
    return parsed;
  }
  
  // Default to now
  return now;
};

// Type definitions for tool arguments
interface StoreMemoryArgs {
  content: string;
  tags?: string[];
  metadata?: Record<string, any>;
}

interface RetrieveMemoryArgs {
  query: string;
  limit?: number;
}

interface RecallMemoryArgs {
  when: string;
  query?: string;
  limit?: number;
}

interface SearchByTagArgs {
  tags: string[];
  match_all?: boolean;
  limit?: number;
}

interface DeleteMemoryArgs {
  id: string;
}

interface DeleteByTagArgs {
  tag: string;
}

interface BackupMemoriesArgs {
  name?: string;
}

// Tool definitions
const tools: Tool[] = [
  {
    name: "store_memory",
    description: "Store a new memory with optional tags and metadata",
    inputSchema: {
      type: "object",
      properties: {
        content: {
          type: "string",
          description: "The content of the memory to store"
        },
        tags: {
          type: "array",
          items: { type: "string" },
          description: "Optional tags to associate with the memory"
        },
        metadata: {
          type: "object",
          description: "Optional metadata to attach to the memory"
        }
      },
      required: ["content"]
    }
  },
  {
    name: "retrieve_memory",
    description: "Retrieve memories based on a query",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Search query to find relevant memories"
        },
        limit: {
          type: "number",
          description: "Maximum number of memories to return (default: 10)"
        }
      },
      required: ["query"]
    }
  },
  {
    name: "recall_memory",
    description: "Recall memories based on natural language time queries",
    inputSchema: {
      type: "object",
      properties: {
        when: {
          type: "string",
          description: "Natural language time query (e.g., 'yesterday', 'last week', '2024-01-15')"
        },
        query: {
          type: "string",
          description: "Optional search query to filter results"
        },
        limit: {
          type: "number",
          description: "Maximum number of memories to return (default: 10)"
        }
      },
      required: ["when"]
    }
  },
  {
    name: "search_by_tag",
    description: "Search memories by tag(s)",
    inputSchema: {
      type: "object",
      properties: {
        tags: {
          type: "array",
          items: { type: "string" },
          description: "Tags to search for"
        },
        match_all: {
          type: "boolean",
          description: "Whether to match all tags (true) or any tag (false, default)"
        },
        limit: {
          type: "number",
          description: "Maximum number of memories to return (default: 10)"
        }
      },
      required: ["tags"]
    }
  },
  {
    name: "delete_memory",
    description: "Delete a specific memory by ID",
    inputSchema: {
      type: "object",
      properties: {
        id: {
          type: "string",
          description: "The ID of the memory to delete"
        }
      },
      required: ["id"]
    }
  },
  {
    name: "delete_by_tag",
    description: "Delete all memories with a specific tag",
    inputSchema: {
      type: "object",
      properties: {
        tag: {
          type: "string",
          description: "The tag to delete memories by"
        }
      },
      required: ["tag"]
    }
  },
  {
    name: "list_tags",
    description: "List all available tags",
    inputSchema: {
      type: "object",
      properties: {}
    }
  },
  {
    name: "check_database_health",
    description: "Check the health and statistics of the memory database",
    inputSchema: {
      type: "object",
      properties: {}
    }
  },
  {
    name: "backup_memories",
    description: "Create a backup of all memories",
    inputSchema: {
      type: "object",
      properties: {
        name: {
          type: "string",
          description: "Optional name for the backup file"
        }
      }
    }
  }
];

// Tool handlers
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: tools,
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "store_memory": {
        const { content, tags = [], metadata = {} } = args as unknown as StoreMemoryArgs;
        const contentHash = hashContent(content);
        
        // Check if memory already exists
        const existing = db.prepare(
          'SELECT id FROM memories WHERE content_hash = ?'
        ).get(contentHash) as { id: string } | undefined;
        
        if (existing) {
          // Update access count and timestamp
          db.prepare(`
            UPDATE memories 
            SET accessed_at = ?, access_count = access_count + 1 
            WHERE id = ?
          `).run(new Date().toISOString(), existing.id);
          
          return {
            content: [{
              type: "text",
              text: `Memory already exists (ID: ${existing.id}). Access count incremented.`
            }]
          };
        }
        
        // Create new memory
        const memoryId = uuidv4();
        const now = new Date().toISOString();
        
        db.prepare(`
          INSERT INTO memories (id, content, content_hash, created_at, updated_at, accessed_at, metadata)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(memoryId, content, contentHash, now, now, now, JSON.stringify(metadata));
        
        // Add tags
        for (const tagName of tags) {
          // Insert or get tag
          db.prepare('INSERT OR IGNORE INTO tags (name) VALUES (?)').run(tagName);
          const tag = db.prepare('SELECT id FROM tags WHERE name = ?').get(tagName) as { id: number };
          
          // Link tag to memory
          db.prepare('INSERT INTO memory_tags (memory_id, tag_id) VALUES (?, ?)')
            .run(memoryId, tag.id);
        }
        
        return {
          content: [{
            type: "text",
            text: `Memory stored successfully with ID: ${memoryId}`
          }]
        };
      }
      
      case "retrieve_memory": {
        const { query, limit = 10 } = args as unknown as RetrieveMemoryArgs;
        
        // Simple text search (in production, use FTS5 or vector search)
        const memories = db.prepare(`
          SELECT m.*, GROUP_CONCAT(t.name) as tags
          FROM memories m
          LEFT JOIN memory_tags mt ON m.id = mt.memory_id
          LEFT JOIN tags t ON mt.tag_id = t.id
          WHERE m.content LIKE ?
          GROUP BY m.id
          ORDER BY m.accessed_at DESC
          LIMIT ?
        `).all(`%${query}%`, limit) as any[];
        
        // Update access timestamps
        const memoryIds = memories.map(m => m.id);
        if (memoryIds.length > 0) {
          const placeholders = memoryIds.map(() => '?').join(',');
          db.prepare(`
            UPDATE memories 
            SET accessed_at = ?, access_count = access_count + 1 
            WHERE id IN (${placeholders})
          `).run(new Date().toISOString(), ...memoryIds);
        }
        
        const results = memories.map(m => ({
          id: m.id,
          content: m.content,
          tags: m.tags ? m.tags.split(',') : [],
          metadata: JSON.parse(m.metadata || '{}'),
          created_at: m.created_at,
          access_count: m.access_count
        }));
        
        return {
          content: [{
            type: "text",
            text: JSON.stringify(results, null, 2)
          }]
        };
      }
      
      case "recall_memory": {
        const { when, query, limit = 10 } = args as unknown as RecallMemoryArgs;
        const timestamp = parseTimestamp(when);
        
        let sql = `
          SELECT m.*, GROUP_CONCAT(t.name) as tags
          FROM memories m
          LEFT JOIN memory_tags mt ON m.id = mt.memory_id
          LEFT JOIN tags t ON mt.tag_id = t.id
          WHERE datetime(m.created_at) >= datetime(?)
        `;
        
        const params: any[] = [timestamp.toISOString()];
        
        if (query) {
          sql += ' AND m.content LIKE ?';
          params.push(`%${query}%`);
        }
        
        sql += ' GROUP BY m.id ORDER BY m.created_at DESC LIMIT ?';
        params.push(limit);
        
        const memories = db.prepare(sql).all(...params) as any[];
        
        const results = memories.map(m => ({
          id: m.id,
          content: m.content,
          tags: m.tags ? m.tags.split(',') : [],
          metadata: JSON.parse(m.metadata || '{}'),
          created_at: m.created_at,
          access_count: m.access_count
        }));
        
        return {
          content: [{
            type: "text",
            text: JSON.stringify(results, null, 2)
          }]
        };
      }
      
      case "search_by_tag": {
        const { tags, match_all = false, limit = 10 } = args as unknown as SearchByTagArgs;
        
        let sql: string;
        const params: any[] = [];
        
        if (match_all) {
          // Match all tags
          sql = `
            SELECT m.*, GROUP_CONCAT(t.name) as all_tags
            FROM memories m
            LEFT JOIN memory_tags mt ON m.id = mt.memory_id
            LEFT JOIN tags t ON mt.tag_id = t.id
            WHERE m.id IN (
              SELECT memory_id
              FROM memory_tags mt
              JOIN tags t ON mt.tag_id = t.id
              WHERE t.name IN (${tags.map(() => '?').join(',')})
              GROUP BY memory_id
              HAVING COUNT(DISTINCT t.name) = ?
            )
            GROUP BY m.id
            ORDER BY m.accessed_at DESC
            LIMIT ?
          `;
          params.push(...tags, tags.length, limit);
        } else {
          // Match any tag
          sql = `
            SELECT DISTINCT m.*, GROUP_CONCAT(t.name) as all_tags
            FROM memories m
            JOIN memory_tags mt ON m.id = mt.memory_id
            JOIN tags t ON mt.tag_id = t.id
            WHERE m.id IN (
              SELECT DISTINCT memory_id
              FROM memory_tags mt2
              JOIN tags t2 ON mt2.tag_id = t2.id
              WHERE t2.name IN (${tags.map(() => '?').join(',')})
            )
            GROUP BY m.id
            ORDER BY m.accessed_at DESC
            LIMIT ?
          `;
          params.push(...tags, limit);
        }
        
        const memories = db.prepare(sql).all(...params) as any[];
        
        const results = memories.map(m => ({
          id: m.id,
          content: m.content,
          tags: m.all_tags ? m.all_tags.split(',') : [],
          metadata: JSON.parse(m.metadata || '{}'),
          created_at: m.created_at,
          access_count: m.access_count
        }));
        
        return {
          content: [{
            type: "text",
            text: JSON.stringify(results, null, 2)
          }]
        };
      }
      
      case "delete_memory": {
        const { id } = args as unknown as DeleteMemoryArgs;
        
        const result = db.prepare('DELETE FROM memories WHERE id = ?').run(id);
        
        if (result.changes > 0) {
          return {
            content: [{
              type: "text",
              text: `Memory ${id} deleted successfully`
            }]
          };
        } else {
          return {
            content: [{
              type: "text",
              text: `Memory ${id} not found`
            }]
          };
        }
      }
      
      case "delete_by_tag": {
        const { tag } = args as unknown as DeleteByTagArgs;
        
        // Get tag ID
        const tagRecord = db.prepare('SELECT id FROM tags WHERE name = ?').get(tag) as { id: number } | undefined;
        
        if (!tagRecord) {
          return {
            content: [{
              type: "text",
              text: `Tag '${tag}' not found`
            }]
          };
        }
        
        // Delete memories with this tag
        const memoryIds = db.prepare(
          'SELECT memory_id FROM memory_tags WHERE tag_id = ?'
        ).all(tagRecord.id) as { memory_id: string }[];
        
        if (memoryIds.length > 0) {
          const placeholders = memoryIds.map(() => '?').join(',');
          const result = db.prepare(
            `DELETE FROM memories WHERE id IN (${placeholders})`
          ).run(...memoryIds.map(r => r.memory_id));
          
          return {
            content: [{
              type: "text",
              text: `Deleted ${result.changes} memories with tag '${tag}'`
            }]
          };
        } else {
          return {
            content: [{
              type: "text",
              text: `No memories found with tag '${tag}'`
            }]
          };
        }
      }
      
      case "list_tags": {
        const tags = db.prepare(`
          SELECT t.name, COUNT(mt.memory_id) as count
          FROM tags t
          LEFT JOIN memory_tags mt ON t.id = mt.tag_id
          GROUP BY t.id
          ORDER BY count DESC, t.name
        `).all() as { name: string; count: number }[];
        
        return {
          content: [{
            type: "text",
            text: JSON.stringify(tags, null, 2)
          }]
        };
      }
      
      case "check_database_health": {
        const stats = {
          total_memories: (db.prepare('SELECT COUNT(*) as count FROM memories').get() as { count: number }).count,
          total_tags: (db.prepare('SELECT COUNT(*) as count FROM tags').get() as { count: number }).count,
          database_size: fs.statSync(MEMORY_DB_PATH).size,
          most_accessed: db.prepare(`
            SELECT content, access_count 
            FROM memories 
            ORDER BY access_count DESC 
            LIMIT 5
          `).all() as { content: string; access_count: number }[],
          recent_memories: db.prepare(`
            SELECT content, created_at 
            FROM memories 
            ORDER BY created_at DESC 
            LIMIT 5
          `).all() as { content: string; created_at: string }[]
        };
        
        return {
          content: [{
            type: "text",
            text: JSON.stringify(stats, null, 2)
          }]
        };
      }
      
      case "backup_memories": {
        const { name } = args as unknown as BackupMemoriesArgs;
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const backupName = name || `memory-backup-${timestamp}.db`;
        const backupPath = path.join(BACKUPS_PATH, backupName);
        
        // Create backup
        try {
          const backupDb = new Database(backupPath);
          db.backup(backupPath);
          backupDb.close();
          
          return {
            content: [{
              type: "text",
              text: `Backup created successfully at: ${backupPath}`
            }]
          };
        } catch (error: any) {
          throw new Error(`Backup failed: ${error.message}`);
        }
      }
      
      default:
        throw new McpError(
          ErrorCode.MethodNotFound,
          `Unknown tool: ${name}`
        );
    }
  } catch (error: any) {
    if (error instanceof McpError) {
      throw error;
    }
    throw new McpError(
      ErrorCode.InternalError,
      `Error executing ${name}: ${error.message}`
    );
  }
});

// Initialize and start the server
async function main() {
  try {
    console.error("Starting Memory MCP Server...");
    
    // Initialize database
    initDatabase();
    console.error("Database initialized");
    
    // Add a small delay to ensure full initialization
    // This helps with timing issues when npx downloads the package
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // Start the server
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("Memory MCP Server running on stdio");
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.error("Shutting down Memory MCP Server...");
  if (db) {
    db.close();
  }
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.error("Shutting down Memory MCP Server...");
  if (db) {
    db.close();
  }
  process.exit(0);
});

// Start the server
main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});