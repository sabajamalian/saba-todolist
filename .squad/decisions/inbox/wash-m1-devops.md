# DevOps Decision: M1 Foundations — CI/CD & Local Dev Environment

**Date:** 2025-01-20  
**Author:** Wash (DevOps)  
**Status:** Implemented  
**Milestone:** M1 (Foundations)

## Context

Saba requested CI/CD pipeline and local development environment setup for the Todoist-style list app. The PRD specifies:
- Build → test → deploy workflow on GitHub Actions
- Azure App Service deployment target
- SQLite single-instance constraint
- npm workspaces monorepo structure (packages/server + packages/web)

## Tasks Completed

### M1-D1: CI Pipeline (`.github/workflows/ci.yml`)

**Status:** ✓ Complete and tested

**Implementation:**
- **Trigger:** Push to `main` and pull requests to `main`
- **Build step:** `npm run build` (compiles TypeScript for both packages, bundles React with Vite)
- **Test step:** `npm test` (runs Vitest suite in packages/server)
- **Caching:** GitHub Actions npm cache enabled for fast builds
- **Node version:** 20 (per architecture decision)

**Key design decisions:**
1. Single `build-and-test` job (no parallelization needed for MVP)
2. Test failures block PRs (no deployment without passing tests)
3. Deploy job scaffolded but commented out pending M6 milestone (Azure infrastructure setup)
4. OIDC authentication prepared for future Azure deployments (permissions, secrets pattern)

**Validation:**
```bash
npm run build      # ✓ Builds web (React + Vite) and server (TypeScript)
npm test           # ✓ Runs 20 tests across 2 test files
```

### M1-D2: Local Development Environment

**Files updated:**
- `README.md` — created with comprehensive setup guide
- `.env.example` — enhanced with detailed variable descriptions and setup instructions
- `packages/server/tsconfig.json` — excludes tests from production build compilation
- `packages/web/tsconfig.json` — adds Vite client types and CSS module support
- `packages/web/src/vite-env.d.ts` — TypeScript declarations for CSS modules
- `packages/server/src/db/connection.ts` — fixed type export for Database connection

**Local dev setup:**
```bash
git clone ...
npm install
cp .env.example .env   # Edit with Google OAuth credentials
npm run dev
# Web: http://localhost:5173
# API: http://localhost:3000
```

**Environment variables documented:**

| Variable | Purpose | Example |
|----------|---------|---------|
| PORT | API server port | 3000 |
| SQLITE_DB_PATH | SQLite database file path | ./data/app.db |
| OAUTH_ISSUER | OAuth provider issuer | https://accounts.google.com |
| OAUTH_CLIENT_ID | Google OAuth credential | (from Google Console) |
| OAUTH_CLIENT_SECRET | Google OAuth credential | (from Google Console) |
| OAUTH_REDIRECT_URI | OAuth callback URL | http://localhost:3000/api/auth/google/callback |
| MCP_BASE_URL | MCP endpoint base URL | http://localhost:3000/mcp |
| SESSION_SECRET | Session encryption secret | (random string) |

**Google OAuth setup steps documented:**
1. Google Cloud Console project creation
2. Enable Google+ API
3. OAuth 2.0 credentials (Web application type)
4. Authorize redirect URIs
5. Copy credentials to .env

## Technical Details

### Build artifacts

- **Web:** `packages/web/dist/` (React SPA, ~170KB gzipped)
- **Server:** `packages/server/dist/` (Express API, TypeScript compiled to ES modules)

### TypeScript configuration fixes

- **Server:** Excluded `__tests__` directory from production build (tests run separately via Vitest)
- **Web:** Added `allowJs: true` and Vite client types for CSS module support
- **Database connection:** Explicit `Database.Database` type export to resolve TypeScript TS4023 error

### npm workspaces

Root `package.json` defines workspace scripts:
- `npm run dev` — runs packages/server and packages/web concurrently
- `npm run build` — builds web first, then server
- `npm start` — starts server in production mode
- `npm test` — runs server tests (vitest)

## Deployment (M6)

The CI workflow includes a commented-out Azure deployment job prepared for M6 milestone:

```yaml
deploy:
  needs: build-and-test
  if: github.ref == 'refs/heads/main'
  runs-on: ubuntu-latest
  environment: production
  permissions:
    id-token: write     # OIDC token exchange
    contents: read
  steps:
    - azure/login@v2    # OIDC-based authentication (no secrets in repo)
    - azure/webapps-deploy@v3
```

**Required GitHub secrets (for M6):**
- `AZURE_CLIENT_ID` (OIDC application ID)
- `AZURE_TENANT_ID` (Azure tenant ID)
- `AZURE_SUBSCRIPTION_ID` (Azure subscription)
- `AZURE_WEBAPP_NAME` (App Service name)

**Database persistence notes:**
- SQLite file stored at `/home/data/app.db` (Linux App Service persistent storage)
- Alternatively: Azure Storage file share mounted to app (Azure Storage Mount)
- Single-instance constraint: no horizontal scaling with SQLite (MVP only)

## Testing

All tests pass locally and in CI:
```
Test Files  2 passed (2)
     Tests  20 passed (20)
  Duration  272ms
```

Tests cover:
- Database schema and migration
- OAuth authentication flow
- User creation and session management

## Success Criteria

✓ CI pipeline builds and tests on every push/PR  
✓ Local dev environment documented and tested  
✓ npm workspaces properly configured  
✓ TypeScript compilation succeeds for both packages  
✓ Environment variable template complete and helpful  
✓ Google OAuth setup steps documented  
✓ Deploy job scaffolded and ready for M6  

## Handoff to Jayne, Kaylee, Zoe

- **Jayne (Backend):** Server code builds successfully; implement M1-B1 through M1-B3
- **Kaylee (Frontend):** Web code builds successfully; implement M1-F1 and M1-F2
- **Zoe (Tester):** Tests run via `npm test` and CI; implement M1-T1 and M1-T2

## Next Steps (Future Milestones)

1. **M6 (Azure Deploy):** Activate deploy job, configure Azure resources, test end-to-end
2. Consider adding ESLint/Prettier to CI pipeline once linting is configured
3. Optional: Add code coverage reporting to CI
