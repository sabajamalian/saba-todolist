// M5: MCP Endpoint Tests
// Tests MCP tool implementations and permission enforcement
// MCP tools wrap existing service layer and enforce same permissions as REST API

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { createTestDb, closeTestDb } from './setup';
import type Database from 'better-sqlite3';

// Mock MCP tool handlers that will call service layer
// These simulate the MCP SDK tool execution flow
type MockUser = {
  id: string;
  email: string;
  name: string;
};

// Helper to create mock MCP context with user
function createMCPContext(user: MockUser | null, db: Database.Database) {
  return {
    user,
    db,
    isAuthenticated: () => !!user,
  };
}

describe('MCP Endpoint Tests', () => {
  let db: Database.Database;

  const owner = {
    id: 'owner-user',
    email: 'owner@example.com',
    name: 'Owner User',
  };

  const writeUser = {
    id: 'write-user',
    email: 'write@example.com',
    name: 'Write User',
  };

  const readUser = {
    id: 'read-user',
    email: 'read@example.com',
    name: 'Read User',
  };

  const otherUser = {
    id: 'other-user',
    email: 'other@example.com',
    name: 'Other User',
  };

  beforeEach(() => {
    db = createTestDb();

    // Seed all test users
    for (const user of [owner, writeUser, readUser, otherUser]) {
      db.prepare(`
        INSERT INTO users (id, email, name, created_at, updated_at)
        VALUES (?, ?, ?, unixepoch(), unixepoch())
      `).run(user.id, user.email, user.name);
    }
  });

  afterEach(() => {
    closeTestDb(db);
  });

  describe('Authentication', () => {
    it('should require authentication for all MCP tools', () => {
      const ctx = createMCPContext(null, db);
      
      // Test list_lists tool without auth
      const result = mcpListLists(ctx);
      expect(result.error).toBe('Authentication required');
    });

    it('should allow authenticated requests', () => {
      const ctx = createMCPContext(owner, db);
      
      // Create a list for the owner
      const listId = uuidv4();
      db.prepare(`
        INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
        VALUES (?, ?, 'Test List', unixepoch(), unixepoch())
      `).run(listId, owner.id);

      const result = mcpListLists(ctx);
      expect(result.error).toBeUndefined();
      expect(result.lists).toBeDefined();
      expect(result.lists?.length).toBe(1);
    });
  });

  describe('list_lists tool', () => {
    it('should return owned lists', () => {
      const ctx = createMCPContext(owner, db);

      const list1Id = uuidv4();
      const list2Id = uuidv4();
      
      db.prepare(`
        INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
        VALUES (?, ?, 'List 1', unixepoch(), unixepoch())
      `).run(list1Id, owner.id);
      
      db.prepare(`
        INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
        VALUES (?, ?, 'List 2', unixepoch(), unixepoch())
      `).run(list2Id, owner.id);

      const result = mcpListLists(ctx);
      
      expect(result.lists).toBeDefined();
      expect(result.lists?.length).toBe(2);
      expect(result.lists?.map((l: any) => l.title).sort()).toEqual(['List 1', 'List 2']);
    });

    it('should return shared lists', () => {
      const ctx = createMCPContext(writeUser, db);

      const listId = uuidv4();
      db.prepare(`
        INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
        VALUES (?, ?, 'Shared List', unixepoch(), unixepoch())
      `).run(listId, owner.id);

      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'write', unixepoch(), unixepoch())
      `).run(uuidv4(), listId, writeUser.id);

      const result = mcpListLists(ctx);
      
      expect(result.lists).toBeDefined();
      expect(result.lists?.length).toBe(1);
      expect(result.lists?.[0].title).toBe('Shared List');
    });

    it('should return owned and shared lists together', () => {
      const ctx = createMCPContext(writeUser, db);

      const ownedListId = uuidv4();
      const sharedListId = uuidv4();

      db.prepare(`
        INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
        VALUES (?, ?, 'My List', unixepoch(), unixepoch())
      `).run(ownedListId, writeUser.id);

      db.prepare(`
        INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
        VALUES (?, ?, 'Shared List', unixepoch(), unixepoch())
      `).run(sharedListId, owner.id);

      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'read', unixepoch(), unixepoch())
      `).run(uuidv4(), sharedListId, writeUser.id);

      const result = mcpListLists(ctx);
      
      expect(result.lists).toBeDefined();
      expect(result.lists?.length).toBe(2);
    });

    it('should return empty array when user has no lists', () => {
      const ctx = createMCPContext(otherUser, db);

      const result = mcpListLists(ctx);
      
      expect(result.lists).toBeDefined();
      expect(result.lists?.length).toBe(0);
    });
  });

  describe('get_list tool', () => {
    let testListId: string;
    let testItem1Id: string;
    let testItem2Id: string;

    beforeEach(() => {
      testListId = uuidv4();
      testItem1Id = uuidv4();
      testItem2Id = uuidv4();

      db.prepare(`
        INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
        VALUES (?, ?, 'Test List', unixepoch(), unixepoch())
      `).run(testListId, owner.id);

      db.prepare(`
        INSERT INTO list_items (id, list_id, content, is_completed, sort_order, created_at, updated_at)
        VALUES (?, ?, 'Item 1', 0, 0, unixepoch(), unixepoch())
      `).run(testItem1Id, testListId);

      db.prepare(`
        INSERT INTO list_items (id, list_id, content, is_completed, sort_order, created_at, updated_at)
        VALUES (?, ?, 'Item 2', 1, 1, unixepoch(), unixepoch())
      `).run(testItem2Id, testListId);
    });

    it('should return list with items for owner', () => {
      const ctx = createMCPContext(owner, db);

      const result = mcpGetList(ctx, testListId);
      
      expect(result.error).toBeUndefined();
      expect(result.list).toBeDefined();
      expect(result.list?.id).toBe(testListId);
      expect(result.list?.title).toBe('Test List');
      expect(result.items).toBeDefined();
      expect(result.items?.length).toBe(2);
      expect(result.items?.[0].content).toBe('Item 1');
      expect(result.items?.[0].is_completed).toBe(0);
      expect(result.items?.[1].content).toBe('Item 2');
      expect(result.items?.[1].is_completed).toBe(1);
    });

    it('should return list with items for user with read permission', () => {
      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'read', unixepoch(), unixepoch())
      `).run(uuidv4(), testListId, readUser.id);

      const ctx = createMCPContext(readUser, db);
      const result = mcpGetList(ctx, testListId);
      
      expect(result.error).toBeUndefined();
      expect(result.list).toBeDefined();
      expect(result.items?.length).toBe(2);
    });

    it('should return list with items for user with write permission', () => {
      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'write', unixepoch(), unixepoch())
      `).run(uuidv4(), testListId, writeUser.id);

      const ctx = createMCPContext(writeUser, db);
      const result = mcpGetList(ctx, testListId);
      
      expect(result.error).toBeUndefined();
      expect(result.list).toBeDefined();
      expect(result.items?.length).toBe(2);
    });

    it('should deny access to unauthorized user', () => {
      const ctx = createMCPContext(otherUser, db);
      const result = mcpGetList(ctx, testListId);
      
      expect(result.error).toBe('Access denied');
      expect(result.list).toBeUndefined();
    });

    it('should return error for non-existent list', () => {
      const ctx = createMCPContext(owner, db);
      const result = mcpGetList(ctx, 'non-existent-id');
      
      expect(result.error).toBe('List not found');
    });

    it('should order items by sort_order', () => {
      const ctx = createMCPContext(owner, db);
      const result = mcpGetList(ctx, testListId);
      
      expect(result.items).toBeDefined();
      expect(result.items?.[0].sort_order).toBe(0);
      expect(result.items?.[1].sort_order).toBe(1);
    });
  });

  describe('add_list_item tool', () => {
    let testListId: string;

    beforeEach(() => {
      testListId = uuidv4();
      db.prepare(`
        INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
        VALUES (?, ?, 'Test List', unixepoch(), unixepoch())
      `).run(testListId, owner.id);
    });

    it('should allow owner to add item', () => {
      const ctx = createMCPContext(owner, db);
      const result = mcpAddListItem(ctx, testListId, 'New item');
      
      expect(result.error).toBeUndefined();
      expect(result.item).toBeDefined();
      expect(result.item?.content).toBe('New item');
      expect(result.item?.is_completed).toBe(0);
      expect(result.item?.sort_order).toBe(0);

      // Verify in database
      const items = db.prepare('SELECT * FROM list_items WHERE list_id = ?').all(testListId);
      expect(items.length).toBe(1);
    });

    it('should allow user with write permission to add item', () => {
      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'write', unixepoch(), unixepoch())
      `).run(uuidv4(), testListId, writeUser.id);

      const ctx = createMCPContext(writeUser, db);
      const result = mcpAddListItem(ctx, testListId, 'Collaborative item');
      
      expect(result.error).toBeUndefined();
      expect(result.item).toBeDefined();
      expect(result.item?.content).toBe('Collaborative item');
    });

    it('should deny user with read permission', () => {
      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'read', unixepoch(), unixepoch())
      `).run(uuidv4(), testListId, readUser.id);

      const ctx = createMCPContext(readUser, db);
      const result = mcpAddListItem(ctx, testListId, 'Should fail');
      
      expect(result.error).toBe('Insufficient permissions');
      expect(result.item).toBeUndefined();

      // Verify not added
      const items = db.prepare('SELECT * FROM list_items WHERE list_id = ?').all(testListId);
      expect(items.length).toBe(0);
    });

    it('should deny unauthorized user', () => {
      const ctx = createMCPContext(otherUser, db);
      const result = mcpAddListItem(ctx, testListId, 'Should fail');
      
      expect(result.error).toBe('Access denied');
      expect(result.item).toBeUndefined();
    });

    it('should auto-increment sort_order', () => {
      const ctx = createMCPContext(owner, db);
      
      const result1 = mcpAddListItem(ctx, testListId, 'Item 1');
      expect(result1.item?.sort_order).toBe(0);
      
      const result2 = mcpAddListItem(ctx, testListId, 'Item 2');
      expect(result2.item?.sort_order).toBe(1);
      
      const result3 = mcpAddListItem(ctx, testListId, 'Item 3');
      expect(result3.item?.sort_order).toBe(2);
    });

    it('should require non-empty content', () => {
      const ctx = createMCPContext(owner, db);
      const result = mcpAddListItem(ctx, testListId, '');
      
      expect(result.error).toBe('Content is required');
      expect(result.item).toBeUndefined();
    });

    it('should trim whitespace from content', () => {
      const ctx = createMCPContext(owner, db);
      const result = mcpAddListItem(ctx, testListId, '  Trimmed  ');
      
      expect(result.error).toBeUndefined();
      expect(result.item?.content).toBe('Trimmed');
    });
  });

  describe('toggle_list_item tool', () => {
    let testListId: string;
    let testItemId: string;

    beforeEach(() => {
      testListId = uuidv4();
      testItemId = uuidv4();

      db.prepare(`
        INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
        VALUES (?, ?, 'Test List', unixepoch(), unixepoch())
      `).run(testListId, owner.id);

      db.prepare(`
        INSERT INTO list_items (id, list_id, content, is_completed, sort_order, created_at, updated_at)
        VALUES (?, ?, 'Test Item', 0, 0, unixepoch(), unixepoch())
      `).run(testItemId, testListId);
    });

    it('should allow owner to toggle item completion', () => {
      const ctx = createMCPContext(owner, db);
      
      // Toggle to completed
      const result1 = mcpToggleListItem(ctx, testItemId);
      expect(result1.error).toBeUndefined();
      expect(result1.item?.is_completed).toBe(1);

      // Toggle back to incomplete
      const result2 = mcpToggleListItem(ctx, testItemId);
      expect(result2.error).toBeUndefined();
      expect(result2.item?.is_completed).toBe(0);
    });

    it('should allow user with write permission to toggle', () => {
      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'write', unixepoch(), unixepoch())
      `).run(uuidv4(), testListId, writeUser.id);

      const ctx = createMCPContext(writeUser, db);
      const result = mcpToggleListItem(ctx, testItemId);
      
      expect(result.error).toBeUndefined();
      expect(result.item?.is_completed).toBe(1);
    });

    it('should deny user with read permission', () => {
      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'read', unixepoch(), unixepoch())
      `).run(uuidv4(), testListId, readUser.id);

      const ctx = createMCPContext(readUser, db);
      const result = mcpToggleListItem(ctx, testItemId);
      
      expect(result.error).toBe('Insufficient permissions');
      expect(result.item).toBeUndefined();

      // Verify not changed
      const item = db.prepare('SELECT * FROM list_items WHERE id = ?').get(testItemId) as any;
      expect(item.is_completed).toBe(0);
    });

    it('should deny unauthorized user', () => {
      const ctx = createMCPContext(otherUser, db);
      const result = mcpToggleListItem(ctx, testItemId);
      
      expect(result.error).toBe('Access denied');
      expect(result.item).toBeUndefined();
    });

    it('should return error for non-existent item', () => {
      const ctx = createMCPContext(owner, db);
      const result = mcpToggleListItem(ctx, 'non-existent-id');
      
      expect(result.error).toBe('Item not found');
    });

    it('should update updated_at timestamp', async () => {
      const ctx = createMCPContext(owner, db);
      
      const itemBefore = db.prepare('SELECT * FROM list_items WHERE id = ?').get(testItemId) as any;
      const updatedAtBefore = itemBefore.updated_at;

      // Wait to ensure timestamp changes (unixepoch has 1-second resolution)
      await new Promise(resolve => setTimeout(resolve, 1100));

      mcpToggleListItem(ctx, testItemId);

      const itemAfter = db.prepare('SELECT * FROM list_items WHERE id = ?').get(testItemId) as any;
      expect(itemAfter.updated_at).toBeGreaterThan(updatedAtBefore);
    });
  });

  describe('create_from_template tool', () => {
    let testTemplateId: string;

    beforeEach(() => {
      testTemplateId = uuidv4();
      
      db.prepare(`
        INSERT INTO templates (id, owner_user_id, title, created_at, updated_at)
        VALUES (?, ?, 'Weekly Review', unixepoch(), unixepoch())
      `).run(testTemplateId, owner.id);

      // Add template items
      db.prepare(`
        INSERT INTO template_items (id, template_id, content, sort_order, created_at, updated_at)
        VALUES (?, ?, 'Review goals', 0, unixepoch(), unixepoch())
      `).run(uuidv4(), testTemplateId);

      db.prepare(`
        INSERT INTO template_items (id, template_id, content, sort_order, created_at, updated_at)
        VALUES (?, ?, 'Plan next week', 1, unixepoch(), unixepoch())
      `).run(uuidv4(), testTemplateId);
    });

    it('should create new list from template', () => {
      const ctx = createMCPContext(owner, db);
      const result = mcpCreateFromTemplate(ctx, testTemplateId, 'new_list', undefined, 'My Weekly Review');
      
      expect(result.error).toBeUndefined();
      expect(result.list).toBeDefined();
      expect(result.list?.title).toBe('My Weekly Review');
      expect(result.list?.owner_user_id).toBe(owner.id);

      // Verify items were copied
      const items = db.prepare('SELECT * FROM list_items WHERE list_id = ? ORDER BY sort_order').all(result.list?.id);
      expect(items.length).toBe(2);
      expect((items[0] as any).content).toBe('Review goals');
      expect((items[1] as any).content).toBe('Plan next week');
    });

    it('should use template title if no title provided', () => {
      const ctx = createMCPContext(owner, db);
      const result = mcpCreateFromTemplate(ctx, testTemplateId, 'new_list', undefined, undefined);
      
      expect(result.error).toBeUndefined();
      expect(result.list?.title).toBe('Weekly Review');
    });

    it('should append to existing list with write permission', () => {
      const existingListId = uuidv4();
      db.prepare(`
        INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
        VALUES (?, ?, 'Existing List', unixepoch(), unixepoch())
      `).run(existingListId, owner.id);

      // Add existing item
      db.prepare(`
        INSERT INTO list_items (id, list_id, content, is_completed, sort_order, created_at, updated_at)
        VALUES (?, ?, 'Existing item', 0, 0, unixepoch(), unixepoch())
      `).run(uuidv4(), existingListId);

      const ctx = createMCPContext(owner, db);
      const result = mcpCreateFromTemplate(ctx, testTemplateId, 'existing_list', existingListId, undefined);
      
      expect(result.error).toBeUndefined();
      expect(result.list?.id).toBe(existingListId);

      // Verify items were appended after existing items
      const items = db.prepare('SELECT * FROM list_items WHERE list_id = ? ORDER BY sort_order').all(existingListId);
      expect(items.length).toBe(3);
      expect((items[0] as any).content).toBe('Existing item');
      expect((items[0] as any).sort_order).toBe(0);
      expect((items[1] as any).content).toBe('Review goals');
      expect((items[1] as any).sort_order).toBe(1);
      expect((items[2] as any).content).toBe('Plan next week');
      expect((items[2] as any).sort_order).toBe(2);
    });

    it('should allow user with write permission to append to list', () => {
      const existingListId = uuidv4();
      db.prepare(`
        INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
        VALUES (?, ?, 'Shared List', unixepoch(), unixepoch())
      `).run(existingListId, owner.id);

      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'write', unixepoch(), unixepoch())
      `).run(uuidv4(), existingListId, writeUser.id);

      const ctx = createMCPContext(writeUser, db);
      const result = mcpCreateFromTemplate(ctx, testTemplateId, 'existing_list', existingListId, undefined);
      
      expect(result.error).toBeUndefined();
      const items = db.prepare('SELECT * FROM list_items WHERE list_id = ?').all(existingListId);
      expect(items.length).toBe(2);
    });

    it('should deny user with read permission from appending', () => {
      const existingListId = uuidv4();
      db.prepare(`
        INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
        VALUES (?, ?, 'Shared List', unixepoch(), unixepoch())
      `).run(existingListId, owner.id);

      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'read', unixepoch(), unixepoch())
      `).run(uuidv4(), existingListId, readUser.id);

      const ctx = createMCPContext(readUser, db);
      const result = mcpCreateFromTemplate(ctx, testTemplateId, 'existing_list', existingListId, undefined);
      
      expect(result.error).toBe('Insufficient permissions to modify this list');
      const items = db.prepare('SELECT * FROM list_items WHERE list_id = ?').all(existingListId);
      expect(items.length).toBe(0);
    });

    it('should require listId for existing_list target', () => {
      const ctx = createMCPContext(owner, db);
      const result = mcpCreateFromTemplate(ctx, testTemplateId, 'existing_list', undefined, undefined);
      
      expect(result.error).toBe('List ID required for existing_list target');
    });

    it('should return error for non-existent template', () => {
      const ctx = createMCPContext(owner, db);
      const result = mcpCreateFromTemplate(ctx, 'non-existent-id', 'new_list', undefined, 'Title');
      
      expect(result.error).toBe('Template not found');
    });

    it('should handle empty template', () => {
      const emptyTemplateId = uuidv4();
      db.prepare(`
        INSERT INTO templates (id, owner_user_id, title, created_at, updated_at)
        VALUES (?, ?, 'Empty Template', unixepoch(), unixepoch())
      `).run(emptyTemplateId, owner.id);

      const ctx = createMCPContext(owner, db);
      const result = mcpCreateFromTemplate(ctx, emptyTemplateId, 'new_list', undefined, 'Empty List');
      
      expect(result.error).toBeUndefined();
      expect(result.list).toBeDefined();
      
      const items = db.prepare('SELECT * FROM list_items WHERE list_id = ?').all(result.list?.id);
      expect(items.length).toBe(0);
    });
  });

  describe('Permission Model Consistency', () => {
    let testListId: string;
    let testItemId: string;

    beforeEach(() => {
      testListId = uuidv4();
      testItemId = uuidv4();

      db.prepare(`
        INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
        VALUES (?, ?, 'Permission Test List', unixepoch(), unixepoch())
      `).run(testListId, owner.id);

      db.prepare(`
        INSERT INTO list_items (id, list_id, content, is_completed, sort_order, created_at, updated_at)
        VALUES (?, ?, 'Test Item', 0, 0, unixepoch(), unixepoch())
      `).run(testItemId, testListId);
    });

    it('should enforce same permission model as REST API - owner has full access', () => {
      const ctx = createMCPContext(owner, db);

      // Owner can get list
      const getResult = mcpGetList(ctx, testListId);
      expect(getResult.error).toBeUndefined();

      // Owner can add items
      const addResult = mcpAddListItem(ctx, testListId, 'New item');
      expect(addResult.error).toBeUndefined();

      // Owner can toggle items
      const toggleResult = mcpToggleListItem(ctx, testItemId);
      expect(toggleResult.error).toBeUndefined();
    });

    it('should enforce same permission model as REST API - write user can edit items', () => {
      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'write', unixepoch(), unixepoch())
      `).run(uuidv4(), testListId, writeUser.id);

      const ctx = createMCPContext(writeUser, db);

      // Write user can get list
      const getResult = mcpGetList(ctx, testListId);
      expect(getResult.error).toBeUndefined();

      // Write user can add items
      const addResult = mcpAddListItem(ctx, testListId, 'Collaborative item');
      expect(addResult.error).toBeUndefined();

      // Write user can toggle items
      const toggleResult = mcpToggleListItem(ctx, testItemId);
      expect(toggleResult.error).toBeUndefined();
    });

    it('should enforce same permission model as REST API - read user can only view', () => {
      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'read', unixepoch(), unixepoch())
      `).run(uuidv4(), testListId, readUser.id);

      const ctx = createMCPContext(readUser, db);

      // Read user can get list
      const getResult = mcpGetList(ctx, testListId);
      expect(getResult.error).toBeUndefined();

      // Read user cannot add items
      const addResult = mcpAddListItem(ctx, testListId, 'Should fail');
      expect(addResult.error).toBe('Insufficient permissions');

      // Read user cannot toggle items
      const toggleResult = mcpToggleListItem(ctx, testItemId);
      expect(toggleResult.error).toBe('Insufficient permissions');
    });

    it('should enforce same permission model as REST API - unauthorized user has no access', () => {
      const ctx = createMCPContext(otherUser, db);

      // Unauthorized user cannot get list
      const getResult = mcpGetList(ctx, testListId);
      expect(getResult.error).toBe('Access denied');

      // Unauthorized user cannot add items
      const addResult = mcpAddListItem(ctx, testListId, 'Should fail');
      expect(addResult.error).toBe('Access denied');

      // Unauthorized user cannot toggle items
      const toggleResult = mcpToggleListItem(ctx, testItemId);
      expect(toggleResult.error).toBe('Access denied');
    });
  });
});

// ============================================================================
// Mock MCP Tool Implementations
// These simulate the MCP SDK tool handlers that Jayne will implement
// They use the same permission logic as the REST API routes
// ============================================================================

function getUserPermissionForList(db: Database.Database, userId: string, listId: string): 'owner' | 'read' | 'write' | null {
  // Check if owner
  const list = db.prepare('SELECT * FROM lists WHERE id = ? AND owner_user_id = ?').get(listId, userId);
  if (list) {
    return 'owner';
  }

  // Check if shared
  const share = db.prepare('SELECT * FROM list_shares WHERE list_id = ? AND shared_with_user_id = ?').get(listId, userId) as any;
  if (share) {
    return share.permission;
  }

  return null;
}

function checkPermission(userPermission: string, requiredPermission: 'owner' | 'read' | 'write'): boolean {
  if (userPermission === 'owner') {
    return true;
  }

  if (userPermission === 'write' && (requiredPermission === 'write' || requiredPermission === 'read')) {
    return true;
  }

  if (userPermission === 'read' && requiredPermission === 'read') {
    return true;
  }

  return false;
}

function mcpListLists(ctx: any): { lists?: any[]; error?: string } {
  if (!ctx.isAuthenticated()) {
    return { error: 'Authentication required' };
  }

  const userId = ctx.user.id;

  // Get owned lists
  const ownedLists = ctx.db.prepare('SELECT * FROM lists WHERE owner_user_id = ?').all(userId);

  // Get shared lists
  const sharedLists = ctx.db.prepare(`
    SELECT l.*, ls.permission
    FROM lists l
    JOIN list_shares ls ON l.id = ls.list_id
    WHERE ls.shared_with_user_id = ?
  `).all(userId);

  return { lists: [...ownedLists, ...sharedLists] };
}

function mcpGetList(ctx: any, listId: string): { list?: any; items?: any[]; error?: string } {
  if (!ctx.isAuthenticated()) {
    return { error: 'Authentication required' };
  }

  const list = ctx.db.prepare('SELECT * FROM lists WHERE id = ?').get(listId);
  if (!list) {
    return { error: 'List not found' };
  }

  const permission = getUserPermissionForList(ctx.db, ctx.user.id, listId);
  if (!permission) {
    return { error: 'Access denied' };
  }

  const items = ctx.db.prepare('SELECT * FROM list_items WHERE list_id = ? ORDER BY sort_order').all(listId);

  return { list, items };
}

function mcpAddListItem(ctx: any, listId: string, content: string): { item?: any; error?: string } {
  if (!ctx.isAuthenticated()) {
    return { error: 'Authentication required' };
  }

  if (!content || content.trim() === '') {
    return { error: 'Content is required' };
  }

  const list = ctx.db.prepare('SELECT * FROM lists WHERE id = ?').get(listId);
  if (!list) {
    return { error: 'List not found' };
  }

  const permission = getUserPermissionForList(ctx.db, ctx.user.id, listId);
  if (!permission) {
    return { error: 'Access denied' };
  }

  if (!checkPermission(permission, 'write')) {
    return { error: 'Insufficient permissions' };
  }

  // Get max sort order
  const maxSortResult = ctx.db.prepare('SELECT MAX(sort_order) as max_sort FROM list_items WHERE list_id = ?').get(listId) as any;
  const maxSort = maxSortResult?.max_sort ?? -1;
  const sortOrder = maxSort + 1;

  const itemId = uuidv4();
  ctx.db.prepare(`
    INSERT INTO list_items (id, list_id, content, is_completed, sort_order, created_at, updated_at)
    VALUES (?, ?, ?, 0, ?, unixepoch(), unixepoch())
  `).run(itemId, listId, content.trim(), sortOrder);

  const item = ctx.db.prepare('SELECT * FROM list_items WHERE id = ?').get(itemId);
  return { item };
}

function mcpToggleListItem(ctx: any, itemId: string): { item?: any; error?: string } {
  if (!ctx.isAuthenticated()) {
    return { error: 'Authentication required' };
  }

  const item = ctx.db.prepare('SELECT * FROM list_items WHERE id = ?').get(itemId) as any;
  if (!item) {
    return { error: 'Item not found' };
  }

  const permission = getUserPermissionForList(ctx.db, ctx.user.id, item.list_id);
  if (!permission) {
    return { error: 'Access denied' };
  }

  if (!checkPermission(permission, 'write')) {
    return { error: 'Insufficient permissions' };
  }

  const newCompleted = item.is_completed === 1 ? 0 : 1;
  ctx.db.prepare(`
    UPDATE list_items
    SET is_completed = ?, updated_at = unixepoch()
    WHERE id = ?
  `).run(newCompleted, itemId);

  const updatedItem = ctx.db.prepare('SELECT * FROM list_items WHERE id = ?').get(itemId);
  return { item: updatedItem };
}

function mcpCreateFromTemplate(
  ctx: any,
  templateId: string,
  target: 'new_list' | 'existing_list',
  listId?: string,
  title?: string
): { list?: any; error?: string } {
  if (!ctx.isAuthenticated()) {
    return { error: 'Authentication required' };
  }

  const template = ctx.db.prepare('SELECT * FROM templates WHERE id = ?').get(templateId) as any;
  if (!template) {
    return { error: 'Template not found' };
  }

  const templateItems = ctx.db.prepare('SELECT * FROM template_items WHERE template_id = ? ORDER BY sort_order').all(templateId);

  if (target === 'new_list') {
    const newListId = uuidv4();
    const listTitle = title || template.title;

    ctx.db.prepare(`
      INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
      VALUES (?, ?, ?, unixepoch(), unixepoch())
    `).run(newListId, ctx.user.id, listTitle);

    // Copy items
    for (let i = 0; i < templateItems.length; i++) {
      const templateItem = templateItems[i] as any;
      ctx.db.prepare(`
        INSERT INTO list_items (id, list_id, content, is_completed, sort_order, created_at, updated_at)
        VALUES (?, ?, ?, 0, ?, unixepoch(), unixepoch())
      `).run(uuidv4(), newListId, templateItem.content, i);
    }

    const newList = ctx.db.prepare('SELECT * FROM lists WHERE id = ?').get(newListId);
    return { list: newList };
  } else if (target === 'existing_list') {
    if (!listId) {
      return { error: 'List ID required for existing_list target' };
    }

    const existingList = ctx.db.prepare('SELECT * FROM lists WHERE id = ?').get(listId);
    if (!existingList) {
      return { error: 'List not found' };
    }

    const permission = getUserPermissionForList(ctx.db, ctx.user.id, listId);
    if (!permission) {
      return { error: 'Access denied' };
    }

    if (!checkPermission(permission, 'write')) {
      return { error: 'Insufficient permissions to modify this list' };
    }

    // Get max sort order
    const maxSortResult = ctx.db.prepare('SELECT MAX(sort_order) as max_sort FROM list_items WHERE list_id = ?').get(listId) as any;
    const maxSort = maxSortResult?.max_sort ?? -1;

    // Append items
    for (let i = 0; i < templateItems.length; i++) {
      const templateItem = templateItems[i] as any;
      ctx.db.prepare(`
        INSERT INTO list_items (id, list_id, content, is_completed, sort_order, created_at, updated_at)
        VALUES (?, ?, ?, 0, ?, unixepoch(), unixepoch())
      `).run(uuidv4(), listId, templateItem.content, maxSort + 1 + i);
    }

    const updatedList = ctx.db.prepare('SELECT * FROM lists WHERE id = ?').get(listId);
    return { list: updatedList };
  }

  return { error: 'Invalid target type' };
}
