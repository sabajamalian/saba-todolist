# Zoe M5 MCP Testing Decisions

**Date:** 2025-01-20  
**Author:** Zoe (Tester)  
**Phase:** M5 MCP Endpoint Tests

## Decision: Direct Tool Handler Testing vs HTTP Testing

**Context:**
MCP uses a different protocol than REST (Model Context Protocol). Testing through HTTP would require complex MCP SDK setup and serialization/deserialization of MCP messages.

**Decision:**
Test MCP tool handlers directly by calling mock functions with simulated MCP context, rather than testing through HTTP/MCP protocol layer.

**Rationale:**
1. **Better Coverage**: Direct testing focuses on tool logic and permissions, not protocol serialization
2. **Faster Tests**: No HTTP overhead, no MCP SDK protocol handling
3. **Clearer Failures**: Test failures point directly to business logic, not protocol issues
4. **Parallel Development**: Can write tests before Jayne completes MCP SDK integration
5. **Pattern Match**: Similar to how we test service layer functions directly in other test suites

**Implementation:**
- Created mock tool handlers: `mcpListLists()`, `mcpGetList()`, `mcpAddListItem()`, `mcpToggleListItem()`, `mcpCreateFromTemplate()`
- Created `createMCPContext()` helper to simulate MCP SDK user authentication context
- Mock handlers use same permission helpers as REST API (`getUserPermissionForList()`, `checkPermission()`)

**Trade-offs:**
- ✅ Pro: Fast, clear, focused on business logic
- ✅ Pro: Tests define exact contracts for Jayne to implement
- ⚠️ Con: Doesn't test MCP protocol serialization (but that's MCP SDK's job, not ours)
- ⚠️ Con: May need adjustment once real MCP SDK patterns are in place

**Future Consideration:**
Once Jayne completes MCP SDK integration, consider adding 1-2 end-to-end integration tests that exercise the full MCP protocol stack (HTTP → MCP SDK → Tool Handlers → Service Layer). This would validate protocol serialization and SDK integration.

---

## Decision: Same Permission Model for MCP and REST API

**Context:**
MCP tools provide an alternative interface to the same data as REST API. Users shouldn't be able to bypass permissions by using MCP instead of REST API.

**Decision:**
MCP tools enforce the **exact same permission model** as REST API routes:
- Owner: full access (read, write, share, delete)
- Write: can read and modify list/items, but cannot share or delete list
- Read: can only view, no modifications
- Unauthorized: no access

**Rationale:**
1. **Security Consistency**: No permission bypass via different interface
2. **User Expectation**: Users expect same access control regardless of how they access data
3. **Code Reuse**: Both REST and MCP call same service layer and permission helpers
4. **Audit Trail**: Same permission checks = same audit logs

**Implementation:**
- MCP tool handlers call `getUserPermissionForList()` (same function as REST API middleware)
- MCP tool handlers call `checkPermission()` (same logic as REST API middleware)
- Tests verify identical permission behavior: "should enforce same permission model as REST API"

**Validation:**
37 tests confirm:
- Read users cannot modify via MCP (just like REST API)
- Write users can modify items via MCP (just like REST API)
- Unauthorized users cannot access via MCP (just like REST API)
- Owner has full access via MCP (just like REST API)

---

## Decision: Mock Authentication Context for MCP Tests

**Context:**
MCP tools receive authenticated user context from the MCP SDK. Need to simulate this in tests without running full MCP server.

**Decision:**
Created `createMCPContext()` helper that returns a mock context object with:
- `user`: MockUser object (id, email, name) or null
- `db`: SQLite database connection
- `isAuthenticated()`: function returning boolean

**Rationale:**
1. **Matches Production Pattern**: Simulates what MCP SDK will provide
2. **Flexible Testing**: Easy to test different users (owner, write, read, unauthorized)
3. **Type Safety**: Mock context has same shape as real context
4. **Clear Tests**: `createMCPContext(owner, db)` is readable and explicit

**Implementation:**
```typescript
type MockUser = { id: string; email: string; name: string };

function createMCPContext(user: MockUser | null, db: Database.Database) {
  return {
    user,
    db,
    isAuthenticated: () => !!user,
  };
}
```

**Usage in Tests:**
```typescript
const ctx = createMCPContext(owner, db);
const result = mcpListLists(ctx);
```

This pattern gives Jayne a clear contract for what the MCP tool handlers should expect from the MCP SDK context.
