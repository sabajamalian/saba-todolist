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

### Next Phase

- Monitor M2 implementation (list/item CRUD) starting next session
- Coordinate API contract updates between Jayne and Kaylee
- Track test coverage for M2 features
- Prepare Azure infrastructure documentation for M6

