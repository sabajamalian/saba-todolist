# Mal — History

## Project Context
**Project:** Todoist-Style Lists + Templates + MCP Connector
**Stack:** Web UI, HTTPS JSON API, MCP endpoint, SQLite (WAL), OAuth/Google, Azure App Service, GitHub Actions
**User:** Saba
**PRD:** prd.md

## Learnings

### Architecture Decisions (2025-01-20)
- **Stack**: TypeScript + Node.js 20, Express 4, React 18 + Vite, SQLite (better-sqlite3 + Drizzle ORM)
- **MCP**: @modelcontextprotocol/sdk, mounted at `/mcp` on same Express server
- **Auth**: Passport.js + passport-google-oauth20, session-based
- **Monorepo**: npm workspaces — `packages/server/` and `packages/web/`
- **Validation**: Zod for request body schemas
- **CI**: GitHub Actions at `.github/workflows/ci.yml`
- **Decision doc**: `.squad/decisions/inbox/mal-architecture.md`
- **Work items**: `WORK_ITEMS.md` (M1 + M2 decomposed for Kaylee, Jayne, Wash, Zoe)

### Key File Paths
- Server entry: `packages/server/src/index.ts`
- DB schema: `packages/server/src/db/schema.ts`
- DB connection: `packages/server/src/db/connection.ts`
- Routes: `packages/server/src/routes/{auth,lists,items,templates}.ts`
- Services: `packages/server/src/services/{lists,items,templates}.ts`
- MCP: `packages/server/src/mcp/{server,tools}.ts`
- Auth: `packages/server/src/auth/google.ts`
- Middleware: `packages/server/src/middleware/{auth,permissions}.ts`
- Frontend entry: `packages/web/src/main.tsx`
- App shell: `packages/web/src/App.tsx`
- Pages: `packages/web/src/pages/{ListsPage,TemplatesPage}.tsx`
- API client: `packages/web/src/api/client.ts`

### User Preferences
- Saba prefers TypeScript, modern tooling, simple stack
- PRD mandates single-instance SQLite, Azure App Service deployment
