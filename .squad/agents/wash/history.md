# Wash — History

## Project Context
**Project:** Todoist-Style Lists + Templates + MCP Connector
**Stack:** Web UI, HTTPS JSON API, MCP endpoint, SQLite (WAL), OAuth/Google, Azure App Service, GitHub Actions
**User:** Saba
**PRD:** prd.md

## Learnings

### M1 — Foundations (DevOps)

#### M1-D1: CI Pipeline (Complete ✓)
- Built GitHub Actions workflow in `.github/workflows/ci.yml`
- Triggers on push to main and pull requests
- Steps: npm ci → npm run build → npm test
- npm cache enabled for fast builds
- Node 20 configured per architecture decision
- Deploy job scaffolded (commented) for M6 milestone with OIDC authentication pattern
- **Testing:** Builds and tests pass locally and ready for CI

#### M1-D2: Local Dev Environment (Complete ✓)
- Created comprehensive `README.md` with quick start, setup steps, and OAuth guide
- Enhanced `.env.example` with all required variables and helpful descriptions
- Fixed TypeScript configuration issues:
  - Server: excluded `__tests__` from production build (tests use vitest separately)
  - Web: added Vite client types and CSS module support
  - Connection: fixed Database type export (TS4023 error)
- Created `AuthContext.tsx` stub for web app (M1-F2 responsibility, Kaylee will implement)
- Validated:
  - `npm run dev` works (starts server on 3000, web on 5173)
  - `npm run build` succeeds for both packages
  - `npm test` runs 20 tests, all passing

#### Key Technical Decisions
1. **Monorepo structure:** npm workspaces with root scripts that control packages/server and packages/web
2. **TypeScript build:** Server excludes tests from compilation; tests run separately via Vitest
3. **CSS modules:** Vite + TypeScript module declarations for type safety
4. **Database initialization:** connection.ts creates SQLite with WAL mode and foreign key constraints enabled
5. **OIDC for Azure:** Deploy job uses OIDC token exchange (no secrets in repo) for future M6 deployment

#### Environment Variables Documented
- PORT, SQLITE_DB_PATH (database)
- OAUTH_ISSUER, OAUTH_CLIENT_ID, OAUTH_CLIENT_SECRET, OAUTH_REDIRECT_URI (Google OAuth)
- MCP_BASE_URL (MCP endpoint)
- SESSION_SECRET (session encryption)

#### Google OAuth Setup Guide
- Documented step-by-step: create Google Cloud project, enable API, create OAuth credentials, authorize redirect URIs
- Redirect URI pattern: `http://localhost:3000/api/auth/google/callback`

#### Handoff Ready
- Jayne: Backend code builds, ready to implement M1-B1–B3
- Kaylee: Frontend code builds, ready to implement M1-F1–F2
- Zoe: Test infrastructure ready (vitest configured), ready to implement M1-T1–T2

### Cross-Team Learnings (Post M1)

- **From Mal:** Architecture finalized. Stack: TypeScript + Node.js 20, Express, React 18 + Vite, Drizzle + SQLite, Passport.js. Monorepo: npm workspaces. All M1–M6 work items decomposed.
- **From Jayne:** Database schema and migrations complete. Auth endpoints ready. Server starts migrations on boot. Database file configurable via SQLITE_DB_PATH env var.
- **From Kaylee:** Frontend builds successfully. Uses Vite dev server with proxy to backend. CSS Modules for styling, Context API for auth state.
- **From Zoe:** Test suite (Vitest + Supertest) ready. 20 tests passing. Pattern: in-memory SQLite, mocked OAuth, test-first approach.

### M6 — Azure Deployment (Complete ✓)

#### M6-D1: GitHub Actions Deploy Workflow (Complete ✓)
- Updated `.github/workflows/ci.yml` to include deploy job
- Triggers on push to main (after CI passes)
- OIDC authentication: exchanges GitHub OIDC token for Azure access token (no secrets in repo)
- Build steps: npm ci → npm run build → package dist/ artifacts
- Deploy via `azure/webapps-deploy@v3` to App Service
- Requires 4 GitHub secrets: AZURE_CLIENT_ID, AZURE_TENANT_ID, AZURE_SUBSCRIPTION_ID, AZURE_WEBAPP_NAME
- Environment: set to `production` (allows approval gate if configured)

#### M6-D2: App Service Configuration (Complete ✓)
- Created `startup.sh`: ensures /home/data exists, installs deps, starts server
  - Compatible with Linux App Service (recommended for Node.js)
- Created `web.config`: IIS configuration for Windows App Service
  - Routes requests through iisnode
  - Hides .env and node_modules
  - Falls back to Node.js for dynamic content
- SQLite database path: `/home/data/app.db` (persistent storage on Linux)
- Environment variables documented: PORT, SQLITE_DB_PATH, OAUTH_*, SESSION_SECRET, MCP_BASE_URL

#### M6-D3: README Deployment Section (Complete ✓)
- Added concise deployment guide with:
  - Environment variables table (8 vars with examples)
  - GitHub secrets table (4 secrets)
  - Setup steps: create App Service, configure OIDC, set env vars, deploy
  - Persistent storage options (Azure Storage mount or Linux /home)
  - Startup configuration notes
- Follows PRD constraint: "not word-heavy" (tables + action items, minimal prose)

#### Security & Architecture Decisions
1. **OIDC over publish profile:** Eliminated storage of sensitive secrets in GitHub
2. **Single-instance SQLite:** Constraint documented; team aware scaling requires DB migration
3. **Persistent storage:** `/home` on Linux is built-in; alternative is Azure Storage mount
4. **Environment separation:** Each env (dev, staging, prod) gets separate App Service + secrets

#### Validation Completed
- Workflow syntax valid
- OIDC pattern matches Microsoft best practices
- README covers all required configuration
- Startup scripts handle both Linux and Windows hosting

### Next Phase

- Monitor deployment during team testing
- Verify OIDC setup in Azure (team ops responsibility)
- Watch for SQLite concurrency issues; recommend WAL mode (already in Jayne's schema)
- Consider Key Vault integration for future (out of scope MVP)

### 2025-03-02: M6 Deployment & Full Build Complete

**Final Status:** ✅ Azure deployment ready, all workflows configured, documentation complete

**M6 Deliverables Finalized:**
- GitHub Actions deploy job with OIDC (no secrets in repo) ✅
- Startup script for Linux App Service ✅
- Web.config for Windows IIS routing ✅
- README deployment section (tables + checklist format) ✅
- SQLite persistence configuration documented ✅

**Cross-Team Integration:**
- **Jayne:** MCP server ready for deployment. Database migrations run on startup. All environment variables documented and configurable.
- **Kaylee:** Web app built as static files in dist/public/. Vite production build optimized and tested.
- **Zoe:** All 234 tests passing. No deployment blockers or configuration issues found.
- **Mal:** Architecture decisions documented. Full session log and orchestration logs compiled.

**Deployment Architecture Validated:**
- OIDC flow removes need for publish profile secrets ✅
- SQLite persistence at /home/data/app.db on Linux ✅
- Single-instance constraint documented (no concurrent writes) ✅
- All required env vars documented with examples ✅
- CI pipeline validates all steps before deployment ✅

**Next Phase:**
- Team creates App Service and configures Azure OIDC (ops responsibility)
- Monitor first deployment for environment variable issues
- Validate SQLite persistence works correctly in cloud
- Test end-to-end functionality post-deployment

