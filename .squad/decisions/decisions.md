# Architecture & Technical Decisions

## 1. Initial Stack & Structure

**Date:** 2025-01-20  
**Author:** Mal (Lead)  
**Status:** Accepted  
**Milestone:** M1

### Technology Stack

- **Language & Runtime:** TypeScript on Node.js 20+
  - Shared language across frontend and backend
  - Strong typing catches bugs early
  - Excellent ecosystem for all PRD requirements

- **API Framework:** Express.js 4.x
  - Battle-tested, minimal learning curve
  - Rich middleware ecosystem (passport, cors, sessions)
  - Easy to mount MCP handler alongside REST routes

- **Frontend:** React 18 + Vite + React Router
  - Component model ideal for list/item/template UI
  - Vite gives fast dev server with HMR
  - Proxy config makes API integration seamless during dev
  - Build output served as static files by Express in production

- **Database:** better-sqlite3 + Drizzle ORM
  - Synchronous, fast, zero-config SQLite driver
  - Lightweight, TypeScript-native ORM
  - WAL mode enabled for read concurrency
  - Schema designed for future Postgres migration

- **MCP SDK:** @modelcontextprotocol/sdk
  - Official TypeScript SDK for Model Context Protocol
  - Handles protocol framing; we define tool schemas and handlers
  - Mounted at `/mcp` on the same Express server

- **Authentication:** Passport.js + passport-google-oauth20
  - Standard OAuth2/OpenID strategy for Google sign-in
  - Session-based auth for web UI
  - Token validation for MCP endpoint

- **Project Structure:** npm workspaces monorepo
  ```
  /
  ├── packages/
  │   ├── server/   (Express API + MCP + auth)
  │   └── web/      (React SPA)
  ├── .github/workflows/ci.yml
  ├── package.json  (workspace root)
  └── tsconfig.base.json
  ```

- **Package Manager:** npm (built-in, no extra tooling)

- **Validation:** Zod for request body validation (runtime type safety)

### Consequences

- Single deployable: Express serves React static build + API + MCP
- Single instance constraint from SQLite (acceptable for MVP)
- Team can work in parallel: Kaylee on `packages/web/`, Jayne on `packages/server/`
- Wash handles CI/CD in `.github/workflows/` and Azure config

---

## 2. Backend Implementation — M1 Foundations

**Date:** 2025-03-01  
**Author:** Jayne (Backend Dev)  
**Status:** Implemented  
**Milestone:** M1

### Implementation Decisions

#### Migration Strategy
**Decision:** Manual SQL in `migrate.ts` that runs on server startup
- Simple approach for MVP
- No external migration tool required
- Idempotent with `CREATE TABLE IF NOT EXISTS`
- Alternative: Use drizzle-kit for production migrations in future

#### Database Timestamp Format
**Decision:** Store timestamps as Unix epoch integers (Drizzle default)
- More portable than SQLite's text datetime
- Easier to query and compare
- Drizzle handles conversion to/from JavaScript Date objects

#### OAuth Credentials Handling
**Decision:** Server starts with warning if OAuth credentials missing
- Allows local development without Google OAuth setup
- Clear warning messages guide developer to set credentials
- Alternative was to fail fast (process.exit), but that's harsh for dev

#### Database File Location
**Decision:** Default to `./data/app.db` relative to server package
- Simple for local development
- Overridable via `SQLITE_DB_PATH` env var for production
- Azure deployment will use persistent storage mount path

#### Session Configuration
**Decision:** Session cookie config in index.ts
- 24-hour max age
- httpOnly for XSS protection
- secure flag only in production (HTTPS requirement)
- CORS enabled for Vite dev server (localhost:5173)

#### Type Safety for Express.User
**Decision:** Global type augmentation in `middleware/auth.ts`
- Extends Express.User interface with our user schema
- TypeScript autocomplete for `req.user` throughout codebase
- Single source of truth for user object shape

### Consequences

**Positive:**
- Clean separation of concerns (schema, migrations, auth, routes)
- Type-safe database operations with Drizzle
- Server can run locally without full OAuth setup
- Ready for M2 list/item implementation

**Negative:**
- Manual migration SQL (not using drizzle-kit generate)
- Need to keep schema.ts and migrate.ts in sync manually

**Team Coordination:**
- Kaylee: Auth UI can call `/api/auth/me` to check auth status
- Kaylee: Auth flow redirects to `/` on success, `/login?error=auth_failed` on failure
- Wash: Will need to configure OAuth credentials in Azure App Service settings
- Wash: Database file path should be set to Azure Storage mount point

---

## 3. Frontend Architecture & Design — M1 Foundations

**Date:** 2025-01-20  
**Author:** Kaylee (Frontend Dev)  
**Status:** Implemented  
**Milestone:** M1

### Design Decisions

#### CSS Modules for Styling
- **Choice:** CSS Modules (*.module.css) over global CSS or CSS-in-JS
- **Rationale:** Component-scoped styles, no naming conflicts, zero runtime cost, works out-of-box with Vite
- **Pattern:** Import as `import styles from './Component.module.css'` then use `className={styles.className}`

#### Context API for Auth State
- **Choice:** React Context API over external state library
- **Rationale:** Built-in, sufficient for MVP auth state, avoids extra dependencies
- **Implementation:** AuthContext wraps entire app, provides `{ user, loading, error, logout }`

#### Protected Route Pattern
- **Choice:** Higher-order component pattern for route protection
- **Implementation:** ProtectedRoute component checks auth state, shows loading spinner while checking, redirects to /login if unauthenticated
- **Usage:** Wraps all authenticated routes in App.tsx

#### Layout Component with Sidebar
- **Choice:** Single Layout component with embedded Sidebar
- **Rationale:** All authenticated pages share same layout, keeps routing clean
- **Responsive:** Sidebar collapses to horizontal nav on mobile (media query @ 768px)

#### Design Aesthetic
- **Color Scheme:** White sidebar, red accent (#db4c3f matching Todoist), gradient login page
- **Typography:** System font stack (-apple-system, BlinkMacSystemFont, Segoe UI, etc.)
- **Icons:** Emoji icons for nav items (📋 Lists, 📄 Templates) - simple, no icon library needed
- **Google OAuth:** Official Google colors in SVG icon for authenticity

#### API Client Pattern
- **Choice:** Simple wrapper function `apiFetch<T>()` over axios or complex client
- **Features:** Generic typing, automatic JSON parsing, error handling, Content-Type header
- **Location:** src/api/client.ts

#### TypeScript Strictness
- **Choice:** Maintain strict TypeScript checks from Mal's architecture
- **Pattern:** Explicit types for User, AuthContextValue, component props

### Consequences

**Positive:**
- Clean, modern UI matching Todoist aesthetic
- Type-safe throughout (no any types)
- Responsive design works on mobile
- Auth flow is clear and secure
- Build passes with no errors or warnings

**Trade-offs:**
- CSS Modules require separate .module.css files (more files, but better organization)
- No advanced state management (fine for MVP, may need Redux/Zustand later)
- Emoji icons are simple but may need proper icon library for more actions

---

## 4. DevOps — M1 Foundations

**Date:** 2025-01-20  
**Author:** Wash (DevOps)  
**Status:** Implemented  
**Milestone:** M1

### M1-D1: CI Pipeline

**Implementation:** GitHub Actions at `.github/workflows/ci.yml`
- **Trigger:** Push to `main` and pull requests to `main`
- **Build step:** `npm run build` (compiles TypeScript for both packages, bundles React with Vite)
- **Test step:** `npm test` (runs Vitest suite)
- **Caching:** GitHub Actions npm cache enabled for fast builds
- **Node version:** 20 (per architecture decision)
- **Design:** Single `build-and-test` job; test failures block PRs
- **Deploy job:** Scaffolded (commented out) pending M6 milestone
- **OIDC:** Prepared for future Azure deployments

### M1-D2: Local Development Environment

**Files:** README.md, .env.example, tsconfig updates, vite-env.d.ts

**Local dev setup:**
```bash
git clone ...
npm install
cp .env.example .env   # Edit with Google OAuth credentials
npm run dev
# Web: http://localhost:5173
# API: http://localhost:3000
```

**Environment Variables:**
- PORT, SQLITE_DB_PATH (database)
- OAUTH_ISSUER, OAUTH_CLIENT_ID, OAUTH_CLIENT_SECRET, OAUTH_REDIRECT_URI (OAuth)
- MCP_BASE_URL, SESSION_SECRET

**TypeScript Configuration Fixes:**
- Server: Excluded `__tests__` from production build
- Web: Added Vite client types and CSS module support
- Database connection: Explicit `Database.Database` type export

---

## 5. Testing — M1 Foundations

**Date:** 2025-01-20  
**Author:** Zoe (Tester)  
**Status:** Accepted  
**Milestone:** M1

### Testing Infrastructure

#### Test Framework: Vitest
- Native ESM support (matches our TypeScript + Node setup)
- Fast, Jest-compatible API
- Built-in coverage reporting
- Better DX than Jest for TypeScript projects

#### HTTP Testing: Supertest
- Industry standard for Express API testing
- Works well with vitest
- Allows testing routes without starting a real server

#### Database Testing Strategy
**In-Memory SQLite for Unit/Integration Tests:**
- Use `:memory:` databases for fast, isolated tests
- Each test gets a fresh database in `beforeEach`
- No cleanup needed, no file I/O overhead

**Schema Embedding (Temporary):**
- Embedded expected schema directly in `db.test.ts`
- Once Jayne implements `migrate.ts`, import and run real migrations
- Tests validate schema structure, foreign keys, indexes, constraints

#### Auth Testing Strategy
**Mock Google OAuth:**
- Don't hit real Google APIs in tests
- Mock passport-google-oauth20 strategy
- Test the callback handler logic, user upsert, session management

**Session Testing:**
- Use in-memory express-session for tests
- Test serialize/deserialize functions
- Test middleware behavior (requireAuth)

#### Test-First Approach
- Write tests against API contracts from WORK_ITEMS.md
- Backend developer can implement to make tests pass
- Tests document expected behavior

### Test Coverage (M1)

**M1-T1: Auth Flow (9 tests)**
- 401 when not authenticated
- User creation on OAuth callback
- /api/auth/me returns user when authenticated
- Logout clears session
- User upsert on repeat logins
- Missing email handling
- Serialize/deserialize for session
- requireAuth middleware protection
- User attachment to request

**M1-T2: Database Schema (11 tests)**
- All 6 tables created (users, lists, list_items, list_shares, templates, template_items)
- WAL mode enabled
- Foreign keys enabled and enforced
- Foreign key cascades work
- Unique constraints enforced
- Check constraints enforced (list_shares.permission)
- Indexes exist on performance-critical columns

### Consequences

**Positive:**
- Fast test suite (20 tests run in <500ms)
- No external dependencies (no real DB files, no OAuth network calls)
- Clear documentation of expected behavior
- Team has patterns to follow for M2, M3, M4 tests

**Negative:**
- WAL mode can't be fully tested with in-memory databases (accepted trade-off)
- Tests may need minor adjustments when real code lands
- Mocked OAuth doesn't catch Google API changes (acceptable for unit tests)
