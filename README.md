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

See `.squad/decisions/inbox/wash-m1-devops.md` for detailed deployment guide and GitHub Actions workflow configuration.

## Contributing

1. Create a feature branch: `git checkout -b feature/my-feature`
2. Make changes, test locally
3. Push and open a PR
4. CI pipeline will run automatically

## License

MIT
