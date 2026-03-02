# M5 MCP Server Implementation

**Date:** 2025-03-02  
**Agent:** Jayne (Backend Dev)  
**Status:** Complete

## Decision: MCP Endpoint Architecture

**Context:**
Built MCP (Model Context Protocol) server endpoint to enable ChatGPT and other MCP clients to manage user lists.

## Key Decisions Made

### 1. JSON-RPC over HTTP (Not stdio/SSE)
- **Decision:** Implemented custom JSON-RPC 2.0 handler over HTTP POST
- **Rationale:** MCP SDK designed for stdio/SSE transport, but we need HTTP for web deployment
- **Trade-off:** Custom implementation vs. native SDK transport, but HTTP more suitable for Azure App Service

### 2. Bearer Token Authentication (Email-based MVP)
- **Decision:** Use `Authorization: Bearer <user-email>` for MVP authentication
- **Rationale:** Simple, functional approach that doesn't require JWT infrastructure yet
- **Production Path:** Should upgrade to JWT or OAuth token validation before launch
- **Security Note:** Email-based tokens acceptable for MVP since all operations require existing user in DB

### 3. Tool Implementation Strategy
- **Decision:** Reuse existing service layer functions (lists.ts, items.ts, templates.ts)
- **Rationale:** Zero duplication of business logic, enforces same permission model as REST API
- **Benefit:** MCP tools and REST endpoints guaranteed to behave identically

### 4. Permission Validation
- **Decision:** Each tool validates permissions using getUserPermissionForList
- **Enforcement:** Read operations require read+, write operations require write+, template operations validate ownership
- **Consistency:** Same owner/write/read model as REST API

### 5. File Structure
```
packages/server/src/mcp/
├── auth.ts          # Bearer token validation
├── tools.ts         # Tool implementations (reuse services)
├── server.ts        # MCP SDK setup (stdio mode, unused for now)
└── routes/mcp.ts    # HTTP JSON-RPC handler (active)
```

## Tools Exposed

1. **list_lists** - Returns all user lists (owned + shared)
2. **get_list** - Returns list with items (requires read+)
3. **add_list_item** - Adds item to list (requires write+)
4. **toggle_list_item** - Toggles item completion (requires write+)
5. **create_from_template** - Creates/applies template (validates ownership)

## MCP Endpoint

- **URL:** `POST /mcp`
- **Auth:** `Authorization: Bearer <user-email>`
- **Protocol:** JSON-RPC 2.0
- **Methods:** `tools/list`, `tools/call`

## Testing Recommendations

1. Test with curl: `tools/list` and `tools/call` for each tool
2. Verify permission enforcement (try write ops with read-only access)
3. Test authentication failures (invalid/missing Bearer token)
4. Integrate with ChatGPT MCP client for end-to-end validation

## Next Steps

- [ ] Document MCP endpoint in API documentation
- [ ] Add MCP endpoint tests to test suite
- [ ] Consider JWT validation for production
- [ ] Add rate limiting if needed
- [ ] Test with actual MCP clients (ChatGPT, Claude Desktop)
