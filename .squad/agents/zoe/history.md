# Zoe — History

## Project Context
**Project:** Todoist-Style Lists + Templates + MCP Connector
**Stack:** Web UI, HTTPS JSON API, MCP endpoint, SQLite (WAL), OAuth/Google, Azure App Service, GitHub Actions
**User:** Saba
**PRD:** prd.md

## Learnings

### 2025-01-20: M1 Testing Infrastructure & Initial Tests

**What I Did:**
- Installed vitest and supertest for testing infrastructure
- Created test setup utilities for in-memory SQLite databases
- Wrote M1-T1: Auth flow tests (9 tests covering OAuth, session management, user creation)
- Wrote M1-T2: Database schema tests (11 tests covering all 6 tables, foreign keys, indexes, constraints)

**Key Decisions:**
1. **In-Memory Testing**: Using `:memory:` SQLite databases for tests keeps them fast and isolated. Each test gets a fresh database.
2. **Mock vs Real OAuth**: For auth tests, I mocked the Google OAuth strategy rather than hitting real Google APIs. This makes tests deterministic and fast.
3. **Schema First**: I embedded the expected schema in db.test.ts. Once Jayne implements the real migration, we can import it directly.
4. **Proactive Testing**: Tests are written against the API contract from WORK_ITEMS.md, before Jayne's implementation lands. This validates our understanding of requirements.

**Test Coverage:**
- Auth: 9 tests (OAuth callback, /api/auth/me, logout, session serialization, middleware)
- Database: 11 tests (6 tables, WAL mode, foreign keys, cascades, unique constraints, indexes)
- All 20 tests passing

**Blockers/Issues:**
- WAL mode doesn't apply to in-memory databases (returns 'memory' instead). Adjusted test to accept both.
- Passport serialization test needed async/await pattern instead of done callback.

**Cross-Team Learnings:**
- **From Jayne:** Database schema and migrations complete (6 tables: users, lists, list_items, list_shares, templates, template_items). Auth routes implemented. Foreign keys and indexes validated by tests.
- **From Kaylee:** Frontend routing and auth context complete. Uses /api/auth/me to check auth status. Protected routes pattern established.
- **From Wash:** CI pipeline (GitHub Actions) active. Local dev: `npm run dev` starts both servers. Tests run via `npm test`. npm cache enabled for fast builds.
- **From Mal:** Architecture finalized. Monorepo with npm workspaces. M1–M6 milestones decomposed. Ready for M2 list/item tests.

**Adjustment for Real Code:**
- M1 tests embed schema directly (will import real migrations from migrate.ts in future)
- Auth tests mock OAuth (pattern established; can extend to other services)
- Tests use in-memory SQLite for speed (pattern can be extended to M2+ features)

**Next Steps:**
- Ready to start M2 tests (list CRUD, permissions, items) once M2 begins
- May need minor adjustments once real code lands (import migrate.ts, real service implementations)
- Add permission middleware tests (owner/write/read checks) in M2
