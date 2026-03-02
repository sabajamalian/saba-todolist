import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from '@modelcontextprotocol/sdk/types.js';
import * as tools from './tools.js';
import { z } from 'zod';

// MCP server setup using @modelcontextprotocol/sdk
// Exposes tools: list_lists, get_list, add_list_item, toggle_list_item, create_from_template

// Define tool schemas
const toolDefinitions: Tool[] = [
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
        listId: {
          type: 'string',
          description: 'The ID of the list to retrieve',
        },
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
        listId: {
          type: 'string',
          description: 'The ID of the list to add the item to',
        },
        content: {
          type: 'string',
          description: 'The content/text of the item',
        },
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
        itemId: {
          type: 'string',
          description: 'The ID of the item to toggle',
        },
      },
      required: ['itemId'],
    },
  },
  {
    name: 'create_from_template',
    description: 'Creates a new list from a template or applies a template to an existing list',
    inputSchema: {
      type: 'object',
      properties: {
        templateId: {
          type: 'string',
          description: 'The ID of the template to use',
        },
        target: {
          type: 'string',
          enum: ['new_list', 'existing_list'],
          description: 'Whether to create a new list or apply to an existing one',
        },
        listId: {
          type: 'string',
          description: 'The ID of the existing list (required if target is existing_list)',
        },
        title: {
          type: 'string',
          description: 'Custom title for the new list (optional, defaults to template title)',
        },
      },
      required: ['templateId', 'target'],
    },
  },
];

export function createMCPServer(userId: string) {
  const server = new Server(
    {
      name: 'saba-todolist',
      version: '1.0.0',
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  // Handle list tools request
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: toolDefinitions,
    };
  });

  // Handle call tool request
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    try {
      switch (name) {
        case 'list_lists': {
          const result = await tools.listLists(userId);
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify(result, null, 2),
              },
            ],
          };
        }

        case 'get_list': {
          const { listId } = args as { listId: string };
          const result = await tools.getList(userId, listId);
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify(result, null, 2),
              },
            ],
          };
        }

        case 'add_list_item': {
          const { listId, content } = args as { listId: string; content: string };
          const result = await tools.addListItem(userId, listId, content);
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify(result, null, 2),
              },
            ],
          };
        }

        case 'toggle_list_item': {
          const { itemId } = args as { itemId: string };
          const result = await tools.toggleListItem(userId, itemId);
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify(result, null, 2),
              },
            ],
          };
        }

        case 'create_from_template': {
          const { templateId, target, listId, title } = args as {
            templateId: string;
            target: 'new_list' | 'existing_list';
            listId?: string;
            title?: string;
          };
          const result = await tools.createListFromTemplate(
            userId,
            templateId,
            target,
            listId,
            title
          );
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify(result, null, 2),
              },
            ],
          };
        }

        default:
          throw new Error(`Unknown tool: ${name}`);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ error: message }, null, 2),
          },
        ],
        isError: true,
      };
    }
  });

  return server;
}

// For standalone MCP server usage (stdio transport)
export async function runStdioServer(userId: string) {
  const server = createMCPServer(userId);
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('MCP server running on stdio');
}

