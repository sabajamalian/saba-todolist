# Decisions

<!-- Canonical decision ledger. Append-only. -->

## M1 — Architecture & Foundations (Mal)

**Date:** 2026-03-02  
**Decision:** TypeScript monorepo with Express backend + React frontend

**Stack Selection:**
- **Language:** TypeScript (strict mode, both server and web)
- **Backend:** Node.js 20, Express 4, Passport.js (OAuth)
- **Database:** SQLite + Drizzle ORM (WAL mode, better-sqlite3)
- **Frontend:** React 18 + Vite, CSS Modules
- **Validation:** Zod for request body schemas
- **Testing:** Vitest + supertest
- **Monorepo:** npm workspaces (packages/server, packages/web)
- **CI/CD:** GitHub Actions
- **Deployment:** Azure App Service with OIDC auth
- **MCP:** @modelcontextprotocol/sdk mounted at /mcp

**Rationale:**
- TypeScript gives type safety across full stack
- Express + Passport: mature, proven auth patterns
- SQLite MVP simplicity, Drizzle for type-safe SQL
- React + Vite: modern frontend tooling with fast dev experience
- Monorepo: shared types and clear separation of concerns

---

## M2 — Permission Model (Jayne & Zoe)

**Date:** 2026-03-02  
**Decision:** Owner/Write/Read permission model with permission middleware

**Permission Levels:**
1. **Owner:** Full access (CRUD, share/unshare, delete list, apply templates)
2. **Write:** Can read and modify items, but cannot share or delete list
3. **Read:** Can only view list and items, no modifications
4. **Unauthorized:** No access

**Implementation:**
- `requireListAccess(level)` middleware resolves user permission via `getUserPermissionForList()`
- Both list and item routes chain this middleware with intelligent listId detection
- Zod validates all request bodies
- Same permission logic used for REST API and MCP tools

**Consistency:**
- REST API and MCP tools enforce identical access control
- No permission bypass via different interface
- Audit trail: same checks = same logs

---

## M3 — Sharing Implementation (Jayne)

**Date:** 2026-03-02  
**Decision:** Email-based sharing with upsert logic

**Key Rules:**
1. Share by email lookup (404 if user not found, MVP no invitation system)
2. Duplicate share updates permission instead of erroring (upsert pattern)
3. Owner-only operations (share, revoke, view shares)
4. Cannot share list with yourself (400 error)

**API Contract:**
- `POST /api/lists/:id/share` — Share with user by email
- `DELETE /api/lists/:id/share/:userId` — Remove share
- `GET /api/lists/:id/shares` — List all shares

**Rationale:**
- Email-based: natural identifier, already used in OAuth
- Upsert: prevents duplicates, allows permission changes without delete+recreate
- Owner-only: prevents permission escalation
- Self-share prevention: avoids confusing UX and database redundancy

---

## M4 — Templates Implementation (Jayne)

**Date:** 2026-03-02  
**Decision:** Template CRUD with two apply modes (new_list, existing_list)

**Apply Modes:**
1. **new_list:** Create new list with template items, optional custom title
2. **existing_list:** Append template items to existing list after max sortOrder

**Sort Order Handling:**
- New list: Items start at 0, 1, 2...
- Existing list: Items start at (max_sort_order + 1) to prevent conflicts

**Constraints:**
- Empty templates allowed (some users want structure first, items later)
- Templates private to owner (no sharing in MVP)
- Manual ownership checks (not using list permission middleware)

**API Contract:**
- `GET /api/templates` — List user's templates
- `POST /api/templates` — Create template
- `PATCH /api/templates/:id` — Update title
- `DELETE /api/templates/:id` — Delete (cascades items)
- `POST /api/templates/:id/items` — Add item
- `POST /api/templates/:id/apply` — Apply to new or existing list

**Rationale:**
- Single apply endpoint: two modes handled by explicit target field
- Append logic: preserves existing item order, new items at bottom
- Private templates: simpler MVP (sharing templates is future enhancement)
- Empty allowed: flexibility for users to scaffold templates

---

## M5 — MCP Server Implementation (Jayne)

**Date:** 2026-03-02  
**Decision:** Custom JSON-RPC 2.0 handler over HTTP with Bearer token auth

**Transport & Auth:**
1. **JSON-RPC over HTTP POST** (not native MCP stdio/SSE)
   - Rationale: MCP SDK designed for stdio/SSE, but HTTP better for web deployment + Azure App Service
   - Trade-off: Custom handler vs native SDK, but HTTP more suitable

2. **Bearer Token Authentication (Email-based MVP)**
   - Format: `Authorization: Bearer <user-email>`
   - Rationale: Simple, functional MVP approach without JWT infrastructure
   - Production path: Upgrade to JWT or OAuth token validation

3. **Service Layer Reuse**
   - MCP tools call same service functions as REST API
   - Zero duplication of business logic
   - Enforces identical permission model

**Tools Implemented:**
1. `list_lists` — All user lists (owned + shared)
2. `get_list` — List detail with items (requires read+)
3. `add_list_item` — Add item to list (requires write+)
4. `toggle_list_item` — Toggle item completion (requires write+)
5. `create_from_template` — Apply template to new or existing list (validates ownership)

**Endpoint:**
- `POST /mcp` — JSON-RPC handler
- **Methods:** `tools/list`, `tools/call`
- **Auth:** Bearer token validation via email lookup

**Consistency:**
- Permission validation: Each tool calls `getUserPermissionForList()` and `checkPermission()`
- Same owner/write/read model as REST API
- No bypass via different interface

**Rationale for Decisions:**
- **HTTP over stdio:** Azure App Service doesn't have stdio for long-lived processes; HTTP is standard deployment pattern
- **Bearer email token:** No OAuth flow needed for MCP; email already identifies user in database
- **Service reuse:** Single source of truth for business logic; easier maintenance
- **Direct permissions:** Each tool responsible for permission validation; explicit > implicit

---

## M5 — MCP Testing Strategy (Zoe)

**Date:** 2026-03-02  
**Decision:** Direct tool handler testing vs HTTP protocol testing

**Testing Approach:**
- Test MCP tool handlers directly by calling mock functions
- Simulate MCP context with `createMCPContext()` helper
- Do NOT test through HTTP/MCP protocol layer

**Mock Context Helper:**
```typescript
type MockUser = { id: string; email: string; name: string };
function createMCPContext(user: MockUser | null, db: Database.Database) {
  return { user, db, isAuthenticated: () => !!user };
}
```

**Rationale:**
1. **Better Coverage:** Direct testing focuses on tool logic and permissions, not protocol
2. **Faster Tests:** No HTTP overhead, no MCP SDK serialization
3. **Clearer Failures:** Test failures point to business logic, not protocol issues
4. **Parallel Dev:** Can test before Jayne completes SDK integration
5. **Pattern Match:** Same as testing service layer functions directly

**Trade-offs:**
- ✅ Pro: Fast, focused, clear contracts
- ✅ Pro: Tests define exact implementation requirements
- ⚠️ Con: Doesn't test MCP protocol serialization (MCP SDK's responsibility)
- ⚠️ Con: May need adjustment for real MCP SDK patterns

**Same Permission Model:**
- MCP tools enforce identical owner/write/read logic as REST API
- 37 tests confirm: read-only cannot modify, write can modify, unauthorized cannot access

---

## M6 — Azure Deployment (Wash)

**Date:** 2026-03-02  
**Decision:** GitHub Actions with OIDC auth, SQLite on App Service, minimal README docs

**GitHub Actions Workflow:**
- **Trigger:** Push to `main` (after CI passes)
- **Environment:** production (optional approval gate)
- **Auth:** OIDC token exchange (no publish profile secrets)
  - Uses `azure/login@v2` with client-id, tenant-id, subscription-id
  - Eliminates need to store sensitive publish profiles
- **Build:** npm ci → npm run build
- **Deploy:** azure/webapps-deploy@v3 to App Service

**OIDC Flow:**
1. GitHub Actions generates OIDC token
2. Exchanges token for Azure access token (no secrets in code)
3. Uses access token to deploy to App Service

**App Service Configuration:**

*Linux App Service:*
- **Startup Script:** `startup.sh`
  - Ensures `/home/data` directory exists
  - Runs `npm ci --omit=dev` (production deps only)
  - Starts server via `npm start`

*Windows App Service:*
- **Web Config:** `web.config`
  - IIS routing through iisnode to Node.js
  - Hides sensitive directories (.env, node_modules)
  - Falls back to web UI if static file not found

**SQLite Persistence:**
- **Production Path:** `/home/data/app.db`
- **Persistence:** App Service `/home` volume is built-in persistent storage
- **Alternative:** Mount Azure Storage file share to `/home/data` if needed
- **Single-Instance Constraint:** SQLite file-lock prevents concurrent writes

**Environment Variables:**
- PORT (default 3000, set by App Service)
- SQLITE_DB_PATH=/home/data/app.db
- OAUTH_GOOGLE_CLIENT_ID, OAUTH_GOOGLE_CLIENT_SECRET
- SESSION_SECRET (random 32+ char string, different per env)
- MCP_BASE_URL (App Service domain)

**README Deployment Section:**
- Tables (env vars, secrets, setup steps)
- Minimal checklist format (not prose)
- Per PRD: "not word-heavy"

**Rationale:**
- **OIDC over Publish Profile:** Microsoft best practice, eliminates secrets in code, supports hardened security posture
- **Single-instance SQLite:** Simple MVP, scales to Postgres later if needed
- **Startup script:** Ensures `/home` directory exists and installs fresh production deps
- **Minimal docs:** Tables + action items, not verbose paragraphs (per PRD)

**Known Limitation:**
- SQLite supports one writer at a time (file-lock)
- App Service must run exactly 1 instance
- Scaling out requires migration to managed database (Postgres, Azure SQL)

---

## Summary

**Consensus Decisions:**
✅ All architecture, API, permission, and deployment decisions made collectively  
✅ Decisions logged in .squad/decisions.md (this file)  
✅ Decisions referenced in orchestration logs for team coordination  
✅ All milestones aligned with PRD requirements
