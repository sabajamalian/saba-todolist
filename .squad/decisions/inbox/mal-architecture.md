# Architecture Decision: Initial Stack & Structure

**Date:** 2025-01-20
**Author:** Mal (Lead)
**Status:** Accepted

## Context

Saba requested a Todoist-style list app with MCP connector, Google OAuth, SQLite, and Azure deployment. PRD calls for a single service hosting Web UI + API + MCP endpoint. Team is small (4 devs + tester + devops). Need a modern, simple stack.

## Decisions

### 1. Language & Runtime
**TypeScript on Node.js 20+**
- Shared language across frontend and backend
- Strong typing catches bugs early
- Excellent ecosystem for all PRD requirements

### 2. API Framework
**Express.js 4.x**
- Battle-tested, widely known, minimal learning curve
- Rich middleware ecosystem (passport, cors, sessions)
- Easy to mount MCP handler alongside REST routes

### 3. Frontend
**React 18 + Vite + React Router**
- Component model ideal for list/item/template UI
- Vite gives fast dev server with HMR
- Proxy config makes API integration seamless during dev
- Build output served as static files by Express in production

### 4. Database
**better-sqlite3 + Drizzle ORM**
- better-sqlite3: synchronous, fast, zero-config SQLite driver
- Drizzle ORM: lightweight, TypeScript-native, schema-as-code
- WAL mode enabled for read concurrency
- Schema designed for future Postgres migration

### 5. MCP SDK
**@modelcontextprotocol/sdk**
- Official TypeScript SDK for Model Context Protocol
- Handles protocol framing; we define tool schemas and handlers
- Mounted at `/mcp` on the same Express server

### 6. Auth
**Passport.js + passport-google-oauth20**
- Standard OAuth2/OpenID strategy for Google sign-in
- Session-based auth for web UI
- Token validation for MCP endpoint

### 7. Project Structure
**npm workspaces monorepo**
```
/
├── packages/
│   ├── server/   (Express API + MCP + auth)
│   └── web/      (React SPA)
├── .github/workflows/ci.yml
├── package.json  (workspace root)
└── tsconfig.base.json
```

### 8. Package Manager
**npm** (built-in, no extra tooling)

### 9. Validation
**Zod** for request body validation (runtime type safety)

## Consequences

- Single deployable: Express serves React static build + API + MCP
- Single instance constraint from SQLite (acceptable for MVP)
- Team can work in parallel: Kaylee on `packages/web/`, Jayne on `packages/server/`
- Wash handles CI/CD in `.github/workflows/` and Azure config
