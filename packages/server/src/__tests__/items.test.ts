// M2-T2: Item CRUD API tests
// Tests create, read, update, delete items
// Tests toggle completion
// Tests sort_order auto-increment
// Tests permission checks (read-only user cannot modify)

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import { v4 as uuidv4 } from 'uuid';
import { createTestDb, closeTestDb } from './setup';
import type Database from 'better-sqlite3';

describe('Item CRUD API', () => {
  let app: express.Application;
  let db: Database.Database;
  let testListId: string;

  const mockUser = {
    id: 'user-1',
    email: 'owner@example.com',
    name: 'List Owner'
  };

  const mockUser2 = {
    id: 'user-2',
    email: 'collaborator@example.com',
    name: 'Collaborator'
  };

  beforeEach(() => {
    db = createTestDb();
    app = express();
    app.use(express.json());

    // Mock authentication middleware
    app.use((req: any, res, next) => {
      const userId = req.headers['x-user-id'] as string || mockUser.id;
      if (userId === mockUser.id) {
        req.user = mockUser;
      } else if (userId === mockUser2.id) {
        req.user = mockUser2;
      }
      req.isAuthenticated = () => !!req.user;
      next();
    });

    // Seed test users
    db.prepare(`
      INSERT INTO users (id, email, name, created_at, updated_at)
      VALUES (?, ?, ?, unixepoch(), unixepoch())
    `).run(mockUser.id, mockUser.email, mockUser.name);
    
    db.prepare(`
      INSERT INTO users (id, email, name, created_at, updated_at)
      VALUES (?, ?, ?, unixepoch(), unixepoch())
    `).run(mockUser2.id, mockUser2.email, mockUser2.name);

    // Create a test list
    testListId = uuidv4();
    db.prepare(`
      INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
      VALUES (?, ?, 'Test List', unixepoch(), unixepoch())
    `).run(testListId, mockUser.id);

    // Helper function to check list access
    const checkListAccess = (listId: string, userId: string): { hasAccess: boolean; permission: 'owner' | 'write' | 'read' | null } => {
      const list = db.prepare('SELECT * FROM lists WHERE id = ?').get(listId);
      if (!list) return { hasAccess: false, permission: null };

      if (list.owner_user_id === userId) {
        return { hasAccess: true, permission: 'owner' };
      }

      const share = db.prepare(`
        SELECT * FROM list_shares 
        WHERE list_id = ? AND shared_with_user_id = ?
      `).get(listId, userId);

      if (share) {
        return { hasAccess: true, permission: share.permission };
      }

      return { hasAccess: false, permission: null };
    };

    // Mount item routes
    const itemsRouter = express.Router();

    // GET /api/lists/:id/items - Get all items in a list
    itemsRouter.get('/lists/:id/items', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { id } = req.params;
      const access = checkListAccess(id, req.user.id);

      if (!access.hasAccess) {
        return res.status(403).json({ error: 'Access denied' });
      }

      try {
        const items = db.prepare(`
          SELECT * FROM list_items 
          WHERE list_id = ?
          ORDER BY sort_order ASC
        `).all(id);

        res.json({ items });
      } catch (error) {
        res.status(500).json({ error: 'Failed to fetch items' });
      }
    });

    // POST /api/lists/:id/items - Create a new item
    itemsRouter.post('/lists/:id/items', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { id } = req.params;
      const { content } = req.body;

      if (!content || typeof content !== 'string' || content.trim() === '') {
        return res.status(400).json({ error: 'Content is required' });
      }

      const access = checkListAccess(id, req.user.id);

      if (!access.hasAccess) {
        return res.status(403).json({ error: 'Access denied' });
      }

      if (access.permission === 'read') {
        return res.status(403).json({ error: 'Write access required' });
      }

      try {
        // Get max sort_order and increment
        const maxSortOrder = db.prepare(`
          SELECT COALESCE(MAX(sort_order), -1) as max_sort 
          FROM list_items 
          WHERE list_id = ?
        `).get(id) as { max_sort: number };

        const newSortOrder = maxSortOrder.max_sort + 1;
        const itemId = uuidv4();

        db.prepare(`
          INSERT INTO list_items (id, list_id, content, is_completed, sort_order, created_at, updated_at)
          VALUES (?, ?, ?, 0, ?, unixepoch(), unixepoch())
        `).run(itemId, id, content.trim(), newSortOrder);

        const item = db.prepare('SELECT * FROM list_items WHERE id = ?').get(itemId);
        res.status(201).json(item);
      } catch (error) {
        res.status(500).json({ error: 'Failed to create item' });
      }
    });

    // PATCH /api/items/:id - Update an item
    itemsRouter.patch('/items/:id', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { id } = req.params;
      const { content, isCompleted } = req.body;

      try {
        const item = db.prepare('SELECT * FROM list_items WHERE id = ?').get(id);

        if (!item) {
          return res.status(404).json({ error: 'Item not found' });
        }

        const access = checkListAccess(item.list_id, req.user.id);

        if (!access.hasAccess) {
          return res.status(403).json({ error: 'Access denied' });
        }

        if (access.permission === 'read') {
          return res.status(403).json({ error: 'Write access required' });
        }

        // Build update query dynamically
        const updates: string[] = [];
        const values: any[] = [];

        if (content !== undefined) {
          if (typeof content !== 'string' || content.trim() === '') {
            return res.status(400).json({ error: 'Content cannot be empty' });
          }
          updates.push('content = ?');
          values.push(content.trim());
        }

        if (isCompleted !== undefined) {
          if (typeof isCompleted !== 'boolean') {
            return res.status(400).json({ error: 'isCompleted must be boolean' });
          }
          updates.push('is_completed = ?');
          values.push(isCompleted ? 1 : 0);
        }

        if (updates.length === 0) {
          return res.status(400).json({ error: 'No fields to update' });
        }

        updates.push('updated_at = unixepoch()');
        values.push(id);

        const query = `UPDATE list_items SET ${updates.join(', ')} WHERE id = ?`;
        db.prepare(query).run(...values);

        const updatedItem = db.prepare('SELECT * FROM list_items WHERE id = ?').get(id);
        res.json(updatedItem);
      } catch (error) {
        res.status(500).json({ error: 'Failed to update item' });
      }
    });

    // DELETE /api/items/:id - Delete an item
    itemsRouter.delete('/items/:id', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { id } = req.params;

      try {
        const item = db.prepare('SELECT * FROM list_items WHERE id = ?').get(id);

        if (!item) {
          return res.status(404).json({ error: 'Item not found' });
        }

        const access = checkListAccess(item.list_id, req.user.id);

        if (!access.hasAccess) {
          return res.status(403).json({ error: 'Access denied' });
        }

        if (access.permission === 'read') {
          return res.status(403).json({ error: 'Write access required' });
        }

        db.prepare('DELETE FROM list_items WHERE id = ?').run(id);
        res.json({ success: true });
      } catch (error) {
        res.status(500).json({ error: 'Failed to delete item' });
      }
    });

    app.use('/api', itemsRouter);
  });

  afterEach(() => {
    closeTestDb(db);
  });

  describe('GET /api/lists/:id/items', () => {
    it('should return items ordered by sort_order', async () => {
      // Create items with different sort orders
      const items = [
        { id: uuidv4(), content: 'Third item', sortOrder: 2 },
        { id: uuidv4(), content: 'First item', sortOrder: 0 },
        { id: uuidv4(), content: 'Second item', sortOrder: 1 }
      ];

      for (const item of items) {
        db.prepare(`
          INSERT INTO list_items (id, list_id, content, is_completed, sort_order, created_at, updated_at)
          VALUES (?, ?, ?, 0, ?, unixepoch(), unixepoch())
        `).run(item.id, testListId, item.content, item.sortOrder);
      }

      const response = await request(app)
        .get(`/api/lists/${testListId}/items`)
        .expect(200);

      expect(response.body.items).toHaveLength(3);
      expect(response.body.items[0].content).toBe('First item');
      expect(response.body.items[1].content).toBe('Second item');
      expect(response.body.items[2].content).toBe('Third item');
    });

    it('should return empty array for list with no items', async () => {
      const response = await request(app)
        .get(`/api/lists/${testListId}/items`)
        .expect(200);

      expect(response.body.items).toEqual([]);
    });

    it('should allow user with read permission to view items', async () => {
      // Share list with read permission
      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'read', unixepoch(), unixepoch())
      `).run(uuidv4(), testListId, mockUser2.id);

      // Create an item
      db.prepare(`
        INSERT INTO list_items (id, list_id, content, is_completed, sort_order, created_at, updated_at)
        VALUES (?, ?, 'Test item', 0, 0, unixepoch(), unixepoch())
      `).run(uuidv4(), testListId);

      const response = await request(app)
        .get(`/api/lists/${testListId}/items`)
        .set('x-user-id', mockUser2.id)
        .expect(200);

      expect(response.body.items).toHaveLength(1);
      expect(response.body.items[0].content).toBe('Test item');
    });

    it('should reject access for user without permission', async () => {
      const response = await request(app)
        .get(`/api/lists/${testListId}/items`)
        .set('x-user-id', mockUser2.id)
        .expect(403);

      expect(response.body.error).toBe('Access denied');
    });
  });

  describe('POST /api/lists/:id/items', () => {
    it('should create item with auto-incremented sort_order', async () => {
      const response1 = await request(app)
        .post(`/api/lists/${testListId}/items`)
        .send({ content: 'First item' })
        .expect(201);

      expect(response1.body.sort_order).toBe(0);
      expect(response1.body.content).toBe('First item');
      expect(response1.body.is_completed).toBe(0); // SQLite stores boolean as 0/1

      const response2 = await request(app)
        .post(`/api/lists/${testListId}/items`)
        .send({ content: 'Second item' })
        .expect(201);

      expect(response2.body.sort_order).toBe(1);
      expect(response2.body.content).toBe('Second item');
    });

    it('should trim whitespace from content', async () => {
      const response = await request(app)
        .post(`/api/lists/${testListId}/items`)
        .send({ content: '  Test item  ' })
        .expect(201);

      expect(response.body.content).toBe('Test item');
    });

    it('should reject empty content', async () => {
      const response = await request(app)
        .post(`/api/lists/${testListId}/items`)
        .send({ content: '' })
        .expect(400);

      expect(response.body.error).toBe('Content is required');
    });

    it('should reject whitespace-only content', async () => {
      const response = await request(app)
        .post(`/api/lists/${testListId}/items`)
        .send({ content: '   ' })
        .expect(400);

      expect(response.body.error).toBe('Content is required');
    });

    it('should reject missing content', async () => {
      const response = await request(app)
        .post(`/api/lists/${testListId}/items`)
        .send({})
        .expect(400);

      expect(response.body.error).toBe('Content is required');
    });

    it('should allow user with write permission to create item', async () => {
      // Share list with write permission
      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'write', unixepoch(), unixepoch())
      `).run(uuidv4(), testListId, mockUser2.id);

      const response = await request(app)
        .post(`/api/lists/${testListId}/items`)
        .set('x-user-id', mockUser2.id)
        .send({ content: 'Item by collaborator' })
        .expect(201);

      expect(response.body.content).toBe('Item by collaborator');
    });

    it('should reject create from user with read-only permission', async () => {
      // Share list with read permission
      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'read', unixepoch(), unixepoch())
      `).run(uuidv4(), testListId, mockUser2.id);

      const response = await request(app)
        .post(`/api/lists/${testListId}/items`)
        .set('x-user-id', mockUser2.id)
        .send({ content: 'Unauthorized item' })
        .expect(403);

      expect(response.body.error).toBe('Write access required');
    });

    it('should default isCompleted to false', async () => {
      const response = await request(app)
        .post(`/api/lists/${testListId}/items`)
        .send({ content: 'New item' })
        .expect(201);

      expect(response.body.is_completed).toBe(0); // SQLite stores boolean as 0/1
    });
  });

  describe('PATCH /api/items/:id', () => {
    let testItemId: string;

    beforeEach(() => {
      testItemId = uuidv4();
      db.prepare(`
        INSERT INTO list_items (id, list_id, content, is_completed, sort_order, created_at, updated_at)
        VALUES (?, ?, 'Original content', 0, 0, unixepoch(), unixepoch())
      `).run(testItemId, testListId);
    });

    it('should update item content', async () => {
      const response = await request(app)
        .patch(`/api/items/${testItemId}`)
        .send({ content: 'Updated content' })
        .expect(200);

      expect(response.body.content).toBe('Updated content');
      expect(response.body.is_completed).toBe(0); // SQLite stores boolean as 0/1
    });

    it('should toggle item completion', async () => {
      const response = await request(app)
        .patch(`/api/items/${testItemId}`)
        .send({ isCompleted: true })
        .expect(200);

      expect(response.body.is_completed).toBe(1); // SQLite stores boolean as 0/1
      expect(response.body.content).toBe('Original content');

      // Toggle back
      const response2 = await request(app)
        .patch(`/api/items/${testItemId}`)
        .send({ isCompleted: false })
        .expect(200);

      expect(response2.body.is_completed).toBe(0); // SQLite stores boolean as 0/1
    });

    it('should update both content and completion', async () => {
      const response = await request(app)
        .patch(`/api/items/${testItemId}`)
        .send({ content: 'New content', isCompleted: true })
        .expect(200);

      expect(response.body.content).toBe('New content');
      expect(response.body.is_completed).toBe(1); // SQLite stores boolean as 0/1
    });

    it('should reject empty content', async () => {
      const response = await request(app)
        .patch(`/api/items/${testItemId}`)
        .send({ content: '' })
        .expect(400);

      expect(response.body.error).toBe('Content cannot be empty');
    });

    it('should reject invalid isCompleted type', async () => {
      const response = await request(app)
        .patch(`/api/items/${testItemId}`)
        .send({ isCompleted: 'yes' })
        .expect(400);

      expect(response.body.error).toBe('isCompleted must be boolean');
    });

    it('should reject update with no fields', async () => {
      const response = await request(app)
        .patch(`/api/items/${testItemId}`)
        .send({})
        .expect(400);

      expect(response.body.error).toBe('No fields to update');
    });

    it('should return 404 for non-existent item', async () => {
      const response = await request(app)
        .patch('/api/items/non-existent-id')
        .send({ content: 'New content' })
        .expect(404);

      expect(response.body.error).toBe('Item not found');
    });

    it('should allow user with write permission to update item', async () => {
      // Share list with write permission
      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'write', unixepoch(), unixepoch())
      `).run(uuidv4(), testListId, mockUser2.id);

      const response = await request(app)
        .patch(`/api/items/${testItemId}`)
        .set('x-user-id', mockUser2.id)
        .send({ content: 'Updated by collaborator' })
        .expect(200);

      expect(response.body.content).toBe('Updated by collaborator');
    });

    it('should reject update from user with read-only permission', async () => {
      // Share list with read permission
      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'read', unixepoch(), unixepoch())
      `).run(uuidv4(), testListId, mockUser2.id);

      const response = await request(app)
        .patch(`/api/items/${testItemId}`)
        .set('x-user-id', mockUser2.id)
        .send({ content: 'Unauthorized update' })
        .expect(403);

      expect(response.body.error).toBe('Write access required');
    });

    it('should update updated_at timestamp', async () => {
      const originalItem = db.prepare('SELECT * FROM list_items WHERE id = ?').get(testItemId);

      // Wait 1 second to ensure timestamp difference (unixepoch has 1-second resolution)
      await new Promise(resolve => setTimeout(resolve, 1100));

      const response = await request(app)
        .patch(`/api/items/${testItemId}`)
        .send({ content: 'Updated content' })
        .expect(200);

      expect(response.body.updated_at).toBeGreaterThan(originalItem.updated_at);
    });
  });

  describe('DELETE /api/items/:id', () => {
    let testItemId: string;

    beforeEach(() => {
      testItemId = uuidv4();
      db.prepare(`
        INSERT INTO list_items (id, list_id, content, is_completed, sort_order, created_at, updated_at)
        VALUES (?, ?, 'To delete', 0, 0, unixepoch(), unixepoch())
      `).run(testItemId, testListId);
    });

    it('should allow owner to delete item', async () => {
      await request(app)
        .delete(`/api/items/${testItemId}`)
        .expect(200);

      // Verify item is deleted
      const item = db.prepare('SELECT * FROM list_items WHERE id = ?').get(testItemId);
      expect(item).toBeUndefined();
    });

    it('should allow user with write permission to delete item', async () => {
      // Share list with write permission
      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'write', unixepoch(), unixepoch())
      `).run(uuidv4(), testListId, mockUser2.id);

      await request(app)
        .delete(`/api/items/${testItemId}`)
        .set('x-user-id', mockUser2.id)
        .expect(200);

      const item = db.prepare('SELECT * FROM list_items WHERE id = ?').get(testItemId);
      expect(item).toBeUndefined();
    });

    it('should reject delete from user with read-only permission', async () => {
      // Share list with read permission
      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'read', unixepoch(), unixepoch())
      `).run(uuidv4(), testListId, mockUser2.id);

      const response = await request(app)
        .delete(`/api/items/${testItemId}`)
        .set('x-user-id', mockUser2.id)
        .expect(403);

      expect(response.body.error).toBe('Write access required');

      // Verify item still exists
      const item = db.prepare('SELECT * FROM list_items WHERE id = ?').get(testItemId);
      expect(item).toBeTruthy();
    });

    it('should return 404 for non-existent item', async () => {
      const response = await request(app)
        .delete('/api/items/non-existent-id')
        .expect(404);

      expect(response.body.error).toBe('Item not found');
    });
  });
});
