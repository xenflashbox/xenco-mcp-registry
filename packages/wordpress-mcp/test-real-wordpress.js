#!/usr/bin/env node

const { spawn } = require('child_process');

console.log('🧪 Testing WordPress MCP Server with Real Site (Xenco Labs)...\n');

// Test configuration
const tests = [
  {
    name: 'List Posts',
    request: {
      jsonrpc: '2.0',
      method: 'tools/call',
      params: {
        name: 'wp_posts_list',
        arguments: {
          per_page: 5,
          status: 'publish'
        }
      },
      id: 1
    }
  },
  {
    name: 'Get Categories',
    request: {
      jsonrpc: '2.0',
      method: 'tools/call',
      params: {
        name: 'wp_categories_list',
        arguments: {
          per_page: 10
        }
      },
      id: 2
    }
  },
  {
    name: 'Get Current User',
    request: {
      jsonrpc: '2.0',
      method: 'tools/call',
      params: {
        name: 'wp_users_me',
        arguments: {}
      },
      id: 3
    }
  },
  {
    name: 'Get Site Settings',
    request: {
      jsonrpc: '2.0',
      method: 'tools/call',
      params: {
        name: 'wp_settings_get',
        arguments: {}
      },
      id: 4
    }
  }
];

let currentTest = 0;
let passedTests = 0;

// Start the MCP server
const server = spawn('node', ['dist/server.js'], {
  env: {
    ...process.env,
    WORDPRESS_BASE_URL: 'https://blog.xencolabs.com',
    WORDPRESS_USERNAME: 'xencolabsadmin',
    WORDPRESS_PASSWORD: 'dfgT4cRD^FfQiahyFL'
  },
  stdio: ['pipe', 'pipe', 'pipe']
});

let responseBuffer = '';

server.stdout.on('data', (data) => {
  responseBuffer += data.toString();
  
  // Try to parse complete JSON responses
  const lines = responseBuffer.split('\n');
  for (let i = 0; i < lines.length - 1; i++) {
    const line = lines[i].trim();
    if (line && line.startsWith('{')) {
      try {
        const response = JSON.parse(line);
        handleResponse(response);
      } catch (e) {
        // Not valid JSON, continue
      }
    }
  }
  // Keep the last incomplete line in the buffer
  responseBuffer = lines[lines.length - 1];
});

server.stderr.on('data', (data) => {
  const output = data.toString();
  if (!output.includes('Ready to handle requests')) {
    console.error('Server output:', output);
  }
});

function handleResponse(response) {
  const test = tests[currentTest - 1];
  console.log(`\n✅ Test "${test.name}" Response:`);
  
  if (response.error) {
    console.log('❌ Error:', response.error);
  } else if (response.result && response.result.content) {
    try {
      const content = JSON.parse(response.result.content[0].text);
      
      // Display meaningful data based on test
      if (test.name === 'List Posts') {
        console.log(`Found ${content.length} posts:`);
        content.slice(0, 3).forEach(post => {
          console.log(`  - "${post.title.rendered}" (ID: ${post.id})`);
        });
      } else if (test.name === 'Get Categories') {
        console.log(`Found ${content.length} categories:`);
        content.slice(0, 5).forEach(cat => {
          console.log(`  - ${cat.name} (${cat.count} posts)`);
        });
      } else if (test.name === 'Get Current User') {
        console.log(`Authenticated as: ${content.name} (${content.email || 'no email'})`);
        console.log(`  Roles:`, content.roles);
      } else if (test.name === 'Get Site Settings') {
        console.log(`Site Title: ${content.title}`);
        console.log(`Tagline: ${content.description}`);
        console.log(`URL: ${content.url}`);
        console.log(`Language: ${content.language}`);
      }
      
      passedTests++;
    } catch (e) {
      console.log('Raw response:', response.result.content[0].text.substring(0, 200) + '...');
    }
  }
  
  runNextTest();
}

function runNextTest() {
  if (currentTest < tests.length) {
    const test = tests[currentTest];
    console.log(`\n🔄 Running test ${currentTest + 1}/${tests.length}: "${test.name}"`);
    
    // Send initialization if first test
    if (currentTest === 0) {
      const initRequest = {
        jsonrpc: '2.0',
        method: 'initialize',
        params: {
          protocolVersion: '0.1.0',
          capabilities: {},
          clientInfo: {
            name: 'test-client',
            version: '1.0.0'
          }
        },
        id: 0
      };
      server.stdin.write(JSON.stringify(initRequest) + '\n');
    }
    
    // Send the test request
    setTimeout(() => {
      server.stdin.write(JSON.stringify(test.request) + '\n');
      currentTest++;
    }, 100);
  } else {
    // All tests complete
    console.log(`\n📊 Test Results: ${passedTests}/${tests.length} passed\n`);
    
    if (passedTests === tests.length) {
      console.log('✅ All tests passed! The new WordPress MCP server works correctly with real WordPress sites.');
    } else {
      console.log('❌ Some tests failed. Check the errors above.');
    }
    
    // Cleanup
    server.kill();
    process.exit(passedTests === tests.length ? 0 : 1);
  }
}

// Start testing after server is ready
setTimeout(() => {
  console.log('🚀 Server ready, starting tests...\n');
  runNextTest();
}, 2000);

// Handle errors
server.on('error', (err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

process.on('SIGINT', () => {
  server.kill();
  process.exit(0);
});