# MCP Endpoint Documentation

## Overview
The MCP (Model Context Protocol) endpoint enables ChatGPT and other MCP clients to interact with your todo lists through a standardized JSON-RPC interface.

## Endpoint
- **URL:** `POST /mcp`
- **Protocol:** JSON-RPC 2.0
- **Authentication:** Bearer token (user email for MVP)

## Authentication
Include your user email as a Bearer token:
```
Authorization: Bearer your-email@example.com
```

## Available Tools

### 1. list_lists
Returns all lists for the authenticated user (owned and shared).

**Request:**
```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/list"
}
```

### 2. get_list
Returns a specific list with all its items.

**Request:**
```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "get_list",
    "arguments": {
      "listId": "list-uuid-here"
    }
  }
}
```

### 3. add_list_item
Adds a new item to a list (requires write access).

**Request:**
```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "method": "tools/call",
  "params": {
    "name": "add_list_item",
    "arguments": {
      "listId": "list-uuid-here",
      "content": "Buy groceries"
    }
  }
}
```

### 4. toggle_list_item
Toggles the completion status of an item (requires write access).

**Request:**
```json
{
  "jsonrpc": "2.0",
  "id": 4,
  "method": "tools/call",
  "params": {
    "name": "toggle_list_item",
    "arguments": {
      "itemId": "item-uuid-here"
    }
  }
}
```

### 5. create_from_template
Creates a new list from a template.

**Request:**
```json
{
  "jsonrpc": "2.0",
  "id": 5,
  "method": "tools/call",
  "params": {
    "name": "create_from_template",
    "arguments": {
      "templateId": "template-uuid-here",
      "target": "new_list",
      "title": "My New List"
    }
  }
}
```

## Permission Model
- **owner**: Full control (CRUD lists, items, shares, delete list)
- **write**: Edit list title, CRUD items, toggle items
- **read**: View only (list and items)

## Error Responses
```json
{
  "jsonrpc": "2.0",
  "error": {
    "code": -32001,
    "message": "Authentication failed"
  },
  "id": null
}
```

Error codes:
- `-32001`: Authentication failed
- `-32601`: Method not found
- `-32603`: Internal server error

## Testing

Test the endpoint with curl:
```bash
curl -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your-email@example.com" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/list"
  }'
```

## Implementation Files
- `packages/server/src/mcp/auth.ts` - Authentication
- `packages/server/src/mcp/tools.ts` - Tool implementations
- `packages/server/src/mcp/server.ts` - MCP SDK setup
- `packages/server/src/routes/mcp.ts` - HTTP handler
