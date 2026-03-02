# Testing Decision: M1 Test Infrastructure & Strategy

**Date:** 2025-01-20
**Author:** Zoe (Tester)
**Status:** Accepted

## Context

M1 milestone requires testing for auth flows and database schema. Needed to establish testing infrastructure and patterns for the team to follow.

## Decisions

### 1. Test Framework: Vitest
- Native ESM support (matches our TypeScript + Node setup)
- Fast, Jest-compatible API
- Built-in coverage reporting
- Better DX than Jest for TypeScript projects

### 2. HTTP Testing: Supertest
- Industry standard for Express API testing
- Works well with vitest
- Allows testing routes without starting a real server

### 3. Database Testing Strategy
**In-Memory SQLite for Unit/Integration Tests:**
- Use `:memory:` databases for fast, isolated tests
- Each test gets a fresh database in `beforeEach`
- No cleanup needed, no file I/O overhead

**Schema Embedding (Temporary):**
- Embedded expected schema directly in `db.test.ts` 
- Once Jayne implements `migrate.ts`, we'll import and run real migrations
- Tests validate schema structure, foreign keys, indexes, constraints

### 4. Auth Testing Strategy
**Mock Google OAuth:**
- Don't hit real Google APIs in tests
- Mock passport-google-oauth20 strategy
- Test the callback handler logic, user upsert, session management

**Session Testing:**
- Use in-memory express-session for tests
- Test serialize/deserialize functions
- Test middleware behavior (requireAuth)

### 5. Test-First Approach
- Write tests against API contracts from WORK_ITEMS.md
- Jayne can implement to make tests pass
- Tests document expected behavior

## Consequences

### Positive
- Fast test suite (20 tests run in <500ms)
- No external dependencies (no real DB files, no OAuth network calls)
- Clear documentation of expected behavior
- Team has patterns to follow for M2, M3, M4 tests

### Negative
- WAL mode can't be fully tested with in-memory databases (accepted trade-off)
- Tests may need minor adjustments when real code lands
- Mocked OAuth doesn't catch Google API changes (acceptable for unit tests)

## Test Coverage Summary

**M1-T1: Auth Flow (9 tests)**
- ✅ 401 when not authenticated
- ✅ User creation on OAuth callback
- ✅ /api/auth/me returns user when authenticated
- ✅ Logout clears session
- ✅ User upsert on repeat logins
- ✅ Missing email handling
- ✅ Serialize/deserialize for session
- ✅ requireAuth middleware protection
- ✅ User attachment to request

**M1-T2: Database Schema (11 tests)**
- ✅ All 6 tables created (users, lists, list_items, list_shares, templates, template_items)
- ✅ WAL mode enabled (adjusted for in-memory)
- ✅ Foreign keys enabled and enforced
- ✅ Foreign key cascades work
- ✅ Unique constraints enforced
- ✅ Check constraints enforced (list_shares.permission)
- ✅ Indexes exist on performance-critical columns

## Next Steps

1. Wait for Jayne's M1 implementation
2. Run tests against real code, adjust if needed
3. Add M2 tests for list CRUD, items, permissions
4. Consider adding E2E tests in later milestones
