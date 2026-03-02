# Jayne — History

## Project Context
**Project:** Todoist-Style Lists + Templates + MCP Connector
**Stack:** Web UI, HTTPS JSON API, MCP endpoint, SQLite (WAL), OAuth/Google, Azure App Service, GitHub Actions
**User:** Saba
**PRD:** prd.md

## Learnings

### 2025-03-01: M1 Backend Foundations Complete

**What I Built:**
- Database schema with all 6 tables (users, lists, list_items, list_shares, templates, template_items)
- Migration system that runs on server startup and creates tables with proper indexes
- Google OAuth integration with Passport.js (upserts users on login)
- Express server with session management, CORS, and auth routes
- Auth middleware (`requireAuth`) for protecting endpoints

**Key Files:**
- `packages/server/src/db/schema.ts` - Drizzle ORM schema definitions with proper indexes
- `packages/server/src/db/migrate.ts` - Migration runner (runs on startup)
- `packages/server/src/db/connection.ts` - SQLite connection with WAL + foreign keys enabled
- `packages/server/src/auth/google.ts` - Passport Google OAuth strategy with user upsert
- `packages/server/src/routes/auth.ts` - Auth routes (GET /google, GET /google/callback, POST /logout, GET /me)
- `packages/server/src/middleware/auth.ts` - requireAuth middleware
- `packages/server/src/index.ts` - Express server with session, passport, CORS, error handling

**Architecture Decisions:**
- SQLite WAL mode enabled for read concurrency
- Foreign keys enabled per-connection (not globally)
- Manual table creation SQL in migrate.ts (simple MVP approach vs drizzle-kit)
- Timestamps stored as Unix epoch integers (Drizzle default)
- OAuth credentials optional at startup (server starts with warning if missing)
- Session-based auth with httpOnly cookies
- In production, serves built web app as static files
- Database file at `./data/app.db` by default (configurable via SQLITE_DB_PATH)

**TypeScript Patterns:**
- Extended Express.User type globally for type safety
- Used Drizzle's schema-as-code approach with proper TypeScript types
- Explicit BetterSqlite3.Database type to avoid export issues

**What Works:**
- Server starts and runs migrations successfully
- Database created with all tables, indexes, constraints
- Health check endpoint responds
- Auth flow structure in place (needs OAuth credentials to test end-to-end)

**Cross-Team Learnings:**
- **From Kaylee:** Frontend ready to integrate with auth endpoints at `/api/auth/me` and `/api/auth/logout`. App checks auth status on load via AuthContext, redirects to `/login` if needed. Sidebar displays user email.
- **From Zoe:** Test patterns established (Vitest + Supertest + in-memory SQLite). 9 auth tests + 11 schema tests passing. Ready to extend with M2 CRUD tests.
- **From Wash:** CI pipeline active (GitHub Actions). Builds and tests on every push/PR. Local dev: `npm run dev` starts both servers. Vite proxy routes `/api` requests to localhost:3000.

**Next Steps for M2:**
- Implement list service & routes (CRUD operations)
- Implement item service & routes (CRUD + toggle completion)
- Add permission middleware (requireListAccess for owner/write/read checks)
- Add Zod validation for request bodies
- Coordinate API response shapes with Kaylee for frontend integration
