# M6 — Azure Deployment (Wash, DevOps)

**Date:** 2024  
**Milestone:** M6 — Azure Deployment  
**Owner:** Wash (DevOps)  

## Decision: GitHub Actions + Azure App Service with OIDC

### Problem
Deploy the Todoist-like lists app to Azure with:
- Secure, secrets-free GitHub Actions workflow (OIDC, not publish profile)
- SQLite persistence on App Service
- Minimal README documentation (per PRD: "not word-heavy")
- Single-instance constraint (SQLite safety)

### Solution

#### M6-D1: GitHub Actions Deploy Workflow
**File:** `.github/workflows/ci.yml`

- **Trigger:** Push to `main` (after CI passes)
- **Environment:** `production` (requires approval if configured)
- **Authentication:** OIDC token exchange (no secrets in code)
  - Uses `azure/login@v2` with `client-id`, `tenant-id`, `subscription-id`
  - No publish profile stored in secrets
- **Build steps:**
  1. Install (npm ci)
  2. Build (npm run build)
  3. Package: copy dist/ + package.json to deployment artifact
  4. Deploy via `azure/webapps-deploy@v3` to `AZURE_WEBAPP_NAME`

**Why:** OIDC eliminates the need to store sensitive publish profiles as GitHub secrets. Microsoft recommends this for hardened security posture.

#### M6-D2: App Service Configuration

**Startup Script:** `startup.sh`
- Ensures `/home/data` directory exists (SQLite volume)
- Runs `npm ci --omit=dev` (production dependencies only)
- Starts server via `npm start`
- Compatible with Linux App Service

**Web Config:** `web.config`
- For Windows App Service hosting (IIS)
- Routes requests through iisnode to Node.js
- Hides sensitive directories (.env, node_modules)
- Falls back to web UI if static file not found

**SQLite Path:**
- Production path: `/home/data/app.db`
- Persistent storage: `/home` on Linux App Service is built-in persistent
- Alternative: Mount Azure Storage file share to `/home/data`

**Environment Variables:**
- `PORT` (default 3000, set by App Service)
- `SQLITE_DB_PATH=/home/data/app.db`
- `OAUTH_*` (from Google Cloud)
- `SESSION_SECRET` (use random string, different per env)
- `MCP_BASE_URL` (App Service domain)

#### M6-D3: README Deployment Section

**Structure:** Tables + minimal checklist
- Environment variables table (8 vars)
- GitHub secrets table (4 secrets)
- Setup steps (6 numbered steps)
- Startup configuration note

**Rationale:** Per PRD requirement "not word-heavy" — use tables and action items, not prose.

### Technical Details

**OIDC Flow:**
```
1. GitHub Actions generates OIDC token
2. Exchanges token for Azure access token
3. Uses access token to deploy to App Service
4. No secrets stored in GitHub
```

**Deployment Artifact:**
- All production code in `dist/` (server build output)
- Web UI static files in `dist/public/` (Vite output)
- package.json and .env.example included
- node_modules installed fresh on App Service

**Single-Instance Constraint:**
- SQLite file-lock prevents concurrent writes
- App Service with SQLite must run one instance only
- Scaling out requires migration to managed DB (Postgres)

### Validation

- ✅ Workflow syntax valid (can be tested via `act` locally)
- ✅ OIDC pattern matches Microsoft best practices
- ✅ README covers required env vars + secrets
- ✅ Startup script ensures data directory exists
- ✅ web.config compatible with Windows App Service

### Open Questions

1. **Azure Storage mount:** If `/home` is insufficient, team should configure Azure Storage file share mount in App Service Configuration → Path mappings
2. **Secrets rotation:** Consider setting up Azure Key Vault for secret management (out of scope for MVP)
3. **Database migrations:** Server should run migrations on startup (handled by Jayne's code)

### Handoff

- README: Quick reference for deployment
- GitHub secrets setup: Team ops/admin responsibility
- Workflow file: Ready to use, adjust `AZURE_WEBAPP_NAME` per environment
- Startup config: Ready for Linux or Windows App Service
