# Todoist-Style Lists + Templates + MCP Connector

A lightweight, collaborative list management app with LLM automation via Model Context Protocol (MCP).

## Quick Start

### Prerequisites
- **Node.js 20+**
- **npm** (included with Node.js)
- **Google OAuth credentials** (see [Setup](#google-oauth-setup))

### Local Development

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/saba-todolist.git
   cd saba-todolist
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   # Edit .env with your values (especially OAuth credentials)
   ```

4. **Start the dev server**
   ```bash
   npm run dev
   ```
   - Web UI: http://localhost:5173
   - API Server: http://localhost:3000

5. **Stop the dev server**
   Press `Ctrl+C` in the terminal.

## Environment Variables

All required variables must be set in your `.env` file. See `.env.example` for template.

| Variable | Description | Example |
|----------|-------------|---------|
| `PORT` | API server port | `3000` |
| `SQLITE_DB_PATH` | Path to SQLite database file | `./data/app.db` |
| `OAUTH_ISSUER` | OAuth provider issuer URL | `https://accounts.google.com` |
| `OAUTH_CLIENT_ID` | Google OAuth client ID | (from Google Console) |
| `OAUTH_CLIENT_SECRET` | Google OAuth client secret | (from Google Console) |
| `OAUTH_REDIRECT_URI` | OAuth callback redirect URI | `http://localhost:3000/api/auth/google/callback` |
| `MCP_BASE_URL` | Base URL for MCP endpoint | `http://localhost:3000/mcp` |
| `SESSION_SECRET` | Secret for session encryption | Use a random string; keep different per environment |

## Google OAuth Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project (or select existing)
3. Enable **Google+ API**
4. Create **OAuth 2.0 credentials**:
   - Type: Web application
   - Authorized redirect URIs: Add `http://localhost:3000/api/auth/google/callback`
5. Copy **Client ID** and **Client Secret** into `.env`

## Project Structure

```
├── packages/
│   ├── server/          # Express API + MCP + OAuth
│   │   ├── src/
│   │   ├── package.json
│   │   └── tsconfig.json
│   ├── web/             # React SPA
│   │   ├── src/
│   │   ├── package.json
│   │   └── tsconfig.json
├── .github/workflows/   # CI/CD pipelines
├── .env.example         # Environment variables template
├── package.json         # Root workspace config
└── tsconfig.base.json   # Shared TypeScript config
```

## Available Commands

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server (web + API concurrently) |
| `npm run build` | Build web + server for production |
| `npm start` | Run server in production mode |
| `npm run lint` | Run ESLint across packages |
| `npm test` | Run all tests (server tests) |

## Stack

- **Frontend**: React 18, Vite, React Router
- **Backend**: Express.js, TypeScript
- **Database**: SQLite (better-sqlite3), Drizzle ORM
- **Auth**: Google OAuth via Passport.js
- **MCP**: @modelcontextprotocol/sdk for ChatGPT automation
- **CI/CD**: GitHub Actions → Azure App Service

## Testing

Run tests with:
```bash
npm test
```

Tests are located in `packages/server/src/__tests__/` and run via Vitest.

## Deployment to Azure

### Prerequisites
- Azure subscription
- Azure App Service (Linux Node.js 20+ runtime recommended)
- GitHub repository with Actions enabled
- Azure OIDC federated identity credentials configured

### Required Environment Variables (App Service Configuration)

| Variable | Description | Example |
|----------|-------------|---------|
| `PORT` | API server port (default: 3000) | `3000` |
| `SQLITE_DB_PATH` | Path to SQLite database (use `/home/data/app.db` on App Service) | `/home/data/app.db` |
| `OAUTH_ISSUER` | Google OAuth issuer | `https://accounts.google.com` |
| `OAUTH_CLIENT_ID` | Google OAuth client ID | (from Google Cloud Console) |
| `OAUTH_CLIENT_SECRET` | Google OAuth client secret | (from Google Cloud Console) |
| `OAUTH_REDIRECT_URI` | OAuth callback (use your App Service domain) | `https://myapp.azurewebsites.net/api/auth/google/callback` |
| `MCP_BASE_URL` | Base URL for MCP endpoint | `https://myapp.azurewebsites.net/mcp` |
| `SESSION_SECRET` | Secure random string for session encryption | Use `openssl rand -base64 32` |

### Required GitHub Secrets (via OIDC)

Set these in your GitHub repository settings:

| Secret | Description |
|--------|-------------|
| `AZURE_CLIENT_ID` | Azure app registration client ID |
| `AZURE_TENANT_ID` | Azure tenant ID |
| `AZURE_SUBSCRIPTION_ID` | Azure subscription ID |
| `AZURE_WEBAPP_NAME` | Your App Service name |

### Setup Steps

1. **Create Azure App Service**
   ```bash
   az appservice plan create --name MyPlan --resource-group MyRG --sku B1 --is-linux
   az webapp create --resource-group MyRG --plan MyPlan --name myapp --runtime "NODE|20-lts"
   ```

2. **Configure OIDC in Azure**
   - Register your GitHub repo in Azure Entra ID
   - Create a federated identity credential for your GitHub repo

3. **Set Environment Variables in App Service**
   - In Azure Portal: App Service → Configuration → Application settings
   - Add each environment variable from the table above

4. **Add GitHub Secrets**
   - Go to GitHub repo → Settings → Secrets and variables → Actions
   - Add `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `AZURE_WEBAPP_NAME`

5. **Configure Persistent Storage**
   - Create an Azure Storage account and file share
   - In App Service → Configuration → Path mappings
   - Mount the file share to `/home/data`
   - Alternatively, use App Service's built-in `/home` persistent storage (Linux only)

6. **Deploy**
   ```bash
   git push origin main
   ```
   GitHub Actions will automatically build, test, and deploy to Azure App Service.

### Startup Configuration

- **Linux App Service**: Uses `npm start` (configured in `package.json`)
- **Windows App Service**: Uses `web.config` and IIS host (included in repo)
- **Data persistence**: SQLite database stored in `/home/data/app.db`

## Contributing

1. Create a feature branch: `git checkout -b feature/my-feature`
2. Make changes, test locally
3. Push and open a PR
4. CI pipeline will run automatically

## License

MIT
