import { Router, Request, Response } from 'express';
import { authenticateMCPRequest } from '../mcp/auth.js';
import { createMCPServer } from '../mcp/server.js';

const router = Router();

// Define JSON-RPC types for better type safety
interface JSONRPCRequest {
  jsonrpc: '2.0';
  id: string | number;
  method: string;
  params?: any;
}

interface JSONRPCResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: any;
  error?: {
    code: number;
    message: string;
  };
}

// MCP endpoint - handles MCP protocol via HTTP POST
// The MCP SDK doesn't have built-in HTTP transport, so we implement a simple JSON-RPC handler
router.post('/', async (req: Request, res: Response) => {
  try {
    // Authenticate the request
    const authResult = await authenticateMCPRequest(req.headers.authorization);
    
    if (!authResult.authenticated || !authResult.userId) {
      return res.status(401).json({
        jsonrpc: '2.0',
        error: {
          code: -32001,
          message: authResult.error || 'Authentication failed',
        },
        id: null,
      } as JSONRPCResponse);
    }

    // Get the JSON-RPC request from body
    const rpcRequest = req.body as JSONRPCRequest;

    // Handle the request through the MCP server
    if (rpcRequest.method === 'tools/list') {
      const tools = [
        {
          name: 'list_lists',
          description: 'Returns all lists for the authenticated user (owned and shared)',
          inputSchema: {
            type: 'object',
            properties: {},
            required: [],
          },
        },
        {
          name: 'get_list',
          description: 'Returns a specific list with all its items',
          inputSchema: {
            type: 'object',
            properties: {
              listId: { type: 'string', description: 'The ID of the list to retrieve' },
            },
            required: ['listId'],
          },
        },
        {
          name: 'add_list_item',
          description: 'Adds a new item to a list (requires write access)',
          inputSchema: {
            type: 'object',
            properties: {
              listId: { type: 'string', description: 'The ID of the list' },
              content: { type: 'string', description: 'The item content' },
            },
            required: ['listId', 'content'],
          },
        },
        {
          name: 'toggle_list_item',
          description: 'Toggles the completion status of an item (requires write access)',
          inputSchema: {
            type: 'object',
            properties: {
              itemId: { type: 'string', description: 'The ID of the item' },
            },
            required: ['itemId'],
          },
        },
        {
          name: 'create_from_template',
          description: 'Creates a new list from a template',
          inputSchema: {
            type: 'object',
            properties: {
              templateId: { type: 'string' },
              target: { type: 'string', enum: ['new_list', 'existing_list'] },
              listId: { type: 'string' },
              title: { type: 'string' },
            },
            required: ['templateId', 'target'],
          },
        },
      ];

      return res.json({
        jsonrpc: '2.0',
        result: { tools },
        id: rpcRequest.id,
      } as JSONRPCResponse);
    }

    if (rpcRequest.method === 'tools/call') {
      // Import tools dynamically
      const tools = await import('../mcp/tools.js');
      const { name, arguments: args } = rpcRequest.params;

      try {
        let result;
        switch (name) {
          case 'list_lists':
            result = await tools.listLists(authResult.userId);
            break;
          case 'get_list':
            result = await tools.getList(authResult.userId, args.listId);
            break;
          case 'add_list_item':
            result = await tools.addListItem(authResult.userId, args.listId, args.content);
            break;
          case 'toggle_list_item':
            result = await tools.toggleListItem(authResult.userId, args.itemId);
            break;
          case 'create_from_template':
            result = await tools.createListFromTemplate(
              authResult.userId,
              args.templateId,
              args.target,
              args.listId,
              args.title
            );
            break;
          default:
            throw new Error(`Unknown tool: ${name}`);
        }

        return res.json({
          jsonrpc: '2.0',
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(result, null, 2),
              },
            ],
          },
          id: rpcRequest.id,
        } as JSONRPCResponse);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        return res.json({
          jsonrpc: '2.0',
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify({ error: message }, null, 2),
              },
            ],
            isError: true,
          },
          id: rpcRequest.id,
        } as JSONRPCResponse);
      }
    }

    // If we don't recognize the method, return an error
    return res.status(400).json({
      jsonrpc: '2.0',
      error: {
        code: -32601,
        message: `Method not found: ${rpcRequest.method}`,
      },
      id: rpcRequest.id,
    } as JSONRPCResponse);

  } catch (error) {
    console.error('MCP handler error:', error);
    return res.status(500).json({
      jsonrpc: '2.0',
      error: {
        code: -32603,
        message: 'Internal server error',
      },
      id: null,
    } as JSONRPCResponse);
  }
});

export default router;
