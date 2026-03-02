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

### 2025-03-01: M2 Lists Backend Complete

**What I Built:**
- Full list CRUD service layer with permission resolution
- Full item CRUD service layer with auto-incrementing sort_order
- Permission middleware that enforces owner/write/read access levels
- Zod validation for all request bodies with detailed error messages
- REST API routes mounted on Express server

**Key Files:**
- `packages/server/src/services/lists.ts` - List business logic (create, getForUser, update, delete, getUserPermission)
- `packages/server/src/services/items.ts` - Item business logic (create, get, update, toggle, delete) with sort order management
- `packages/server/src/middleware/permissions.ts` - requireListAccess middleware (validates read/write/owner permissions)
- `packages/server/src/routes/lists.ts` - List API routes: GET/POST /api/lists, PATCH/DELETE /api/lists/:id
- `packages/server/src/routes/items.ts` - Item API routes: GET/POST /api/lists/:id/items, PATCH/DELETE/toggle /api/items/:id
- `packages/server/src/index.ts` - Updated to mount list and item routes

**Implementation Details:**
- **List service:** getListsForUser returns owned lists + shared lists, each annotated with permission level ('owner', 'read', 'write')
- **Item service:** New items automatically get sortOrder = max(existingOrders) + 1 for the list
- **Permission middleware:** Resolves listId from URL params (for list routes) or by querying item.listId (for item routes), then checks permissions
- **Permission model:** Owner can do everything, write can CRUD items + edit title, read can only view, DELETE list is owner-only
- **Validation:** Zod schemas enforce title length (1-255), content length (1-1000), and return 400 with field-specific errors

**API Surface Implemented:**
```
GET    /api/lists              (requireAuth)
POST   /api/lists              (requireAuth)
PATCH  /api/lists/:id          (requireAuth + write)
DELETE /api/lists/:id          (requireAuth + owner)
GET    /api/lists/:id/items    (requireAuth + read)
POST   /api/lists/:id/items    (requireAuth + write)
PATCH  /api/items/:id          (requireAuth + write)
POST   /api/items/:id/toggle   (requireAuth + write)
DELETE /api/items/:id          (requireAuth + write)
```

**What Works:**
- TypeScript build succeeds with no errors
- All routes properly chained with auth + permission middleware
- Permission checks differentiate between owner/write/read
- Items automatically ordered by sortOrder on fetch
- Validation errors return structured JSON with field details

**Architecture Decisions:**
- Item routes mounted on /api (not /api/items) to support both /lists/:id/items and /items/:id paths in one router
- Permission middleware handles both list-level and item-level routes intelligently by inspecting the path
- Used Zod safeParse for validation (returns structured errors instead of throwing)
- sortOrder calculation uses DESC orderBy + limit(1) to get max value efficiently

**Next Steps for M3:**
- Implement sharing endpoints: POST /api/lists/:id/share, DELETE /api/lists/:id/share/:userId
- Update getListsForUser to return sharing status (who list is shared with, if owner)
- Add share management UI components (coordinate with Kaylee)
- Coordinate API response shapes with Kaylee for frontend integration

### 2025-03-02: M2 Cross-Agent Coordination

**Cross-Team Integration:**
- **From Kaylee:** All M2 frontend components complete. Lists sidebar, ListDetail view, ItemRow, and hooks integrate perfectly with backend API. UI correctly enforces permission model (owner can delete, write can edit items/title, read is view-only). Sidebar shows user email and oauth flow working smoothly.
- **From Zoe:** All 118 tests passing (M1: 20 + M2: 98). Permission tests validate that permission middleware correctly enforces owner/write/read/unauthorized scenarios. List CRUD, item CRUD, and validation all tested comprehensively. No issues found in API contracts.
- **From Wash:** CI pipeline validates entire test suite on every push/PR. Both backend and frontend build successfully. Vite proxy routes work for local dev (localhost:3000 backend, localhost:5173 frontend).

**API Contract Finalized:**
- Lists: GET /api/lists (owned + shared), GET /api/lists/:id, POST /api/lists, PATCH /api/lists/:id (write+), DELETE /api/lists/:id (owner)
- Items: GET /api/lists/:id/items (read+), POST /api/lists/:id/items (write+), PATCH /api/items/:id (write+), POST /api/items/:id/toggle (write+), DELETE /api/items/:id (write+)
- Validation: Zod schemas enforce title/content constraints, permission middleware enforces access control
- Response format: JSON with proper 401/403/404 error codes, structured validation errors on 400
