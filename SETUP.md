# Setup Instructions for MCP Servers Repository

## Initial Setup (One-Time)

1. **Clone the repository:**
```bash
git clone https://github.com/xenflashbox/mcp-servers.git
cd mcp-servers
```

2. **Copy these files to the repository:**
```bash
cp -r /home/xen/docker/appdata/blogcraft-mcp/mcp-servers-init/* .
cp -r /home/xen/docker/appdata/blogcraft-mcp/mcp-servers-init/.github .
cp /home/xen/docker/appdata/blogcraft-mcp/mcp-servers-init/.npmrc .
cp /home/xen/docker/appdata/blogcraft-mcp/mcp-servers-init/.gitignore .
```

3. **Make the initial commit:**
```bash
git add .
git commit -m "Initial commit: Set up MCP servers repository with GitHub Actions"
git push origin main
```

## Making Packages Public

After the initial commit, you need to make each package public on GitHub:

### Option 1: Via GitHub Web UI
1. Go to: https://github.com/xenflashbox/mcp-servers/packages
2. Click on each package
3. Click "Package settings" (gear icon)
4. Scroll to "Danger Zone"
5. Click "Change visibility"
6. Select "Public"
7. Type the package name to confirm

### Option 2: Via GitHub CLI
Install GitHub CLI if you haven't:
```bash
curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg | sudo dd of=/usr/share/keyrings/githubcli-archive-keyring.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" | sudo tee /etc/apt/sources.list.d/github-cli.list > /dev/null
sudo apt update
sudo apt install gh
```

Authenticate:
```bash
gh auth login
```

Make all packages public:
```bash
for package in memory-mcp wordpress-mcp orchestrator-hub-mcp seo-panel-mcp mautic-mcp supabase-admin-mcp grok-mcp simple-test-mcp wordpress-mcp-proxy; do
  gh api --method PATCH "/orgs/xenflashbox/packages/npm/$package" -f visibility=public
done
```

## Adding Package Source Code

To add the actual package source code for automated publishing:

1. Create a `packages/` directory in the repository
2. Copy each MCP server into its subdirectory:
```bash
mkdir -p packages
cp -r /home/xen/docker/appdata/blogcraft-mcp/servers/memory-mcp-server packages/memory-mcp
cp -r /home/xen/docker/appdata/blogcraft-mcp/servers/wordpress-mcp-server packages/wordpress-mcp
# ... etc for each package
```

3. Update each package's `package.json` to ensure:
   - Name is `@xenflashbox/[package-name]`
   - Has `"publishConfig": { "registry": "https://npm.pkg.github.com/", "access": "public" }`

4. Commit and push - GitHub Actions will automatically publish!

## Testing

After making packages public, test with:
```bash
# Should work without authentication
npx @xenflashbox/simple-test-mcp
npx @xenflashbox/memory-mcp
```

## Troubleshooting

If packages don't appear public:
1. Ensure the repository has at least one commit
2. Check package visibility at: https://github.com/xenflashbox?tab=packages
3. Verify the package names match exactly (case-sensitive)
4. Try logging out and accessing without authentication to verify public status