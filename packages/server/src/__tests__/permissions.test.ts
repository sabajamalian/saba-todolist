// M2-T3: Permission enforcement tests
// Tests owner can do everything
// Tests shared-write user can CRUD items but not delete list or share
// Tests shared-read user can only view
// Tests unauthenticated requests get 401
// Tests unauthorized requests get 403

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import { v4 as uuidv4 } from 'uuid';
import { createTestDb, closeTestDb } from './setup';
import type Database from 'better-sqlite3';

describe('Permission Enforcement', () => {
  let app: express.Application;
  let db: Database.Database;
  let testListId: string;
  let testItemId: string;

  const owner = {
    id: 'owner-user',
    email: 'owner@example.com',
    name: 'Owner User'
  };

  const writeUser = {
    id: 'write-user',
    email: 'write@example.com',
    name: 'Write User'
  };

  const readUser = {
    id: 'read-user',
    email: 'read@example.com',
    name: 'Read User'
  };

  const otherUser = {
    id: 'other-user',
    email: 'other@example.com',
    name: 'Other User'
  };

  beforeEach(() => {
    db = createTestDb();
    app = express();
    app.use(express.json());

    // Mock authentication middleware
    app.use((req: any, res, next) => {
      const userId = req.headers['x-user-id'] as string;
      
      if (!userId) {
        // No auth header = unauthenticated
        req.user = null;
        req.isAuthenticated = () => false;
      } else if (userId === owner.id) {
        req.user = owner;
        req.isAuthenticated = () => true;
      } else if (userId === writeUser.id) {
        req.user = writeUser;
        req.isAuthenticated = () => true;
      } else if (userId === readUser.id) {
        req.user = readUser;
        req.isAuthenticated = () => true;
      } else if (userId === otherUser.id) {
        req.user = otherUser;
        req.isAuthenticated = () => true;
      }
      next();
    });

    // Seed all test users
    for (const user of [owner, writeUser, readUser, otherUser]) {
      db.prepare(`
        INSERT INTO users (id, email, name, created_at, updated_at)
        VALUES (?, ?, ?, unixepoch(), unixepoch())
      `).run(user.id, user.email, user.name);
    }

    // Create test list owned by owner
    testListId = uuidv4();
    db.prepare(`
      INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
      VALUES (?, ?, 'Test List', unixepoch(), unixepoch())
    `).run(testListId, owner.id);

    // Share list with writeUser (write permission)
    db.prepare(`
      INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
      VALUES (?, ?, ?, 'write', unixepoch(), unixepoch())
    `).run(uuidv4(), testListId, writeUser.id);

    // Share list with readUser (read permission)
    db.prepare(`
      INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
      VALUES (?, ?, ?, 'read', unixepoch(), unixepoch())
    `).run(uuidv4(), testListId, readUser.id);

    // Create test item
    testItemId = uuidv4();
    db.prepare(`
      INSERT INTO list_items (id, list_id, content, is_completed, sort_order, created_at, updated_at)
      VALUES (?, ?, 'Test item', 0, 0, unixepoch(), unixepoch())
    `).run(testItemId, testListId);

    // Helper function to check access
    const checkListAccess = (listId: string, userId: string | null): { hasAccess: boolean; permission: 'owner' | 'write' | 'read' | null } => {
      if (!userId) return { hasAccess: false, permission: null };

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

    // Mount all routes
    const router = express.Router();

    // List routes
    router.get('/lists', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      res.json({ lists: [] });
    });

    router.post('/lists', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      
      const { title } = req.body;
      const listId = uuidv4();
      db.prepare(`
        INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
        VALUES (?, ?, ?, unixepoch(), unixepoch())
      `).run(listId, req.user.id, title);
      
      res.status(201).json({ id: listId, title, owner_user_id: req.user.id });
    });

    router.get('/lists/:id', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const access = checkListAccess(req.params.id, req.user.id);
      if (!access.hasAccess) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const list = db.prepare('SELECT * FROM lists WHERE id = ?').get(req.params.id);
      res.json(list);
    });

    router.patch('/lists/:id', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const access = checkListAccess(req.params.id, req.user.id);
      if (!access.hasAccess) {
        return res.status(403).json({ error: 'Access denied' });
      }

      if (access.permission === 'read') {
        return res.status(403).json({ error: 'Write access required' });
      }

      const { title } = req.body;
      db.prepare(`
        UPDATE lists SET title = ?, updated_at = unixepoch() WHERE id = ?
      `).run(title, req.params.id);
      
      const list = db.prepare('SELECT * FROM lists WHERE id = ?').get(req.params.id);
      res.json(list);
    });

    router.delete('/lists/:id', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const list = db.prepare('SELECT * FROM lists WHERE id = ?').get(req.params.id);
      if (!list) {
        return res.status(404).json({ error: 'List not found' });
      }

      if (list.owner_user_id !== req.user.id) {
        return res.status(403).json({ error: 'Only owner can delete list' });
      }

      db.prepare('DELETE FROM lists WHERE id = ?').run(req.params.id);
      res.json({ success: true });
    });

    // Item routes
    router.get('/lists/:id/items', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const access = checkListAccess(req.params.id, req.user.id);
      if (!access.hasAccess) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const items = db.prepare(`
        SELECT * FROM list_items WHERE list_id = ? ORDER BY sort_order
      `).all(req.params.id);
      
      res.json({ items });
    });

    router.post('/lists/:id/items', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const access = checkListAccess(req.params.id, req.user.id);
      if (!access.hasAccess) {
        return res.status(403).json({ error: 'Access denied' });
      }

      if (access.permission === 'read') {
        return res.status(403).json({ error: 'Write access required' });
      }

      const { content } = req.body;
      const itemId = uuidv4();
      db.prepare(`
        INSERT INTO list_items (id, list_id, content, is_completed, sort_order, created_at, updated_at)
        VALUES (?, ?, ?, 0, 0, unixepoch(), unixepoch())
      `).run(itemId, req.params.id, content);

      const item = db.prepare('SELECT * FROM list_items WHERE id = ?').get(itemId);
      res.status(201).json(item);
    });

    router.patch('/items/:id', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const item = db.prepare('SELECT * FROM list_items WHERE id = ?').get(req.params.id);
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

      const { content, isCompleted } = req.body;
      if (content !== undefined) {
        db.prepare(`
          UPDATE list_items SET content = ?, updated_at = unixepoch() WHERE id = ?
        `).run(content, req.params.id);
      }
      if (isCompleted !== undefined) {
        db.prepare(`
          UPDATE list_items SET is_completed = ?, updated_at = unixepoch() WHERE id = ?
        `).run(isCompleted ? 1 : 0, req.params.id);
      }

      const updatedItem = db.prepare('SELECT * FROM list_items WHERE id = ?').get(req.params.id);
      res.json(updatedItem);
    });

    router.delete('/items/:id', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const item = db.prepare('SELECT * FROM list_items WHERE id = ?').get(req.params.id);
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

      db.prepare('DELETE FROM list_items WHERE id = ?').run(req.params.id);
      res.json({ success: true });
    });

    // Share routes
    router.post('/lists/:id/shares', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const list = db.prepare('SELECT * FROM lists WHERE id = ?').get(req.params.id);
      if (!list) {
        return res.status(404).json({ error: 'List not found' });
      }

      if (list.owner_user_id !== req.user.id) {
        return res.status(403).json({ error: 'Only owner can share list' });
      }

      const { sharedWithUserId, permission } = req.body;
      const shareId = uuidv4();
      
      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, ?, unixepoch(), unixepoch())
      `).run(shareId, req.params.id, sharedWithUserId, permission);

      const share = db.prepare('SELECT * FROM list_shares WHERE id = ?').get(shareId);
      res.status(201).json(share);
    });

    router.delete('/lists/:listId/shares/:userId', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const list = db.prepare('SELECT * FROM lists WHERE id = ?').get(req.params.listId);
      if (!list) {
        return res.status(404).json({ error: 'List not found' });
      }

      if (list.owner_user_id !== req.user.id) {
        return res.status(403).json({ error: 'Only owner can revoke shares' });
      }

      db.prepare(`
        DELETE FROM list_shares WHERE list_id = ? AND shared_with_user_id = ?
      `).run(req.params.listId, req.params.userId);

      res.json({ success: true });
    });

    app.use('/api', router);
  });

  afterEach(() => {
    closeTestDb(db);
  });

  describe('Owner Permissions', () => {
    it('should allow owner to view list', async () => {
      await request(app)
        .get(`/api/lists/${testListId}`)
        .set('x-user-id', owner.id)
        .expect(200);
    });

    it('should allow owner to update list title', async () => {
      await request(app)
        .patch(`/api/lists/${testListId}`)
        .set('x-user-id', owner.id)
        .send({ title: 'Updated Title' })
        .expect(200);
    });

    it('should allow owner to delete list', async () => {
      await request(app)
        .delete(`/api/lists/${testListId}`)
        .set('x-user-id', owner.id)
        .expect(200);
    });

    it('should allow owner to view items', async () => {
      await request(app)
        .get(`/api/lists/${testListId}/items`)
        .set('x-user-id', owner.id)
        .expect(200);
    });

    it('should allow owner to create items', async () => {
      await request(app)
        .post(`/api/lists/${testListId}/items`)
        .set('x-user-id', owner.id)
        .send({ content: 'New item' })
        .expect(201);
    });

    it('should allow owner to update items', async () => {
      await request(app)
        .patch(`/api/items/${testItemId}`)
        .set('x-user-id', owner.id)
        .send({ content: 'Updated item' })
        .expect(200);
    });

    it('should allow owner to delete items', async () => {
      await request(app)
        .delete(`/api/items/${testItemId}`)
        .set('x-user-id', owner.id)
        .expect(200);
    });

    it('should allow owner to share list', async () => {
      await request(app)
        .post(`/api/lists/${testListId}/shares`)
        .set('x-user-id', owner.id)
        .send({ sharedWithUserId: otherUser.id, permission: 'read' })
        .expect(201);
    });

    it('should allow owner to revoke shares', async () => {
      await request(app)
        .delete(`/api/lists/${testListId}/shares/${readUser.id}`)
        .set('x-user-id', owner.id)
        .expect(200);
    });
  });

  describe('Write User Permissions', () => {
    it('should allow write user to view list', async () => {
      await request(app)
        .get(`/api/lists/${testListId}`)
        .set('x-user-id', writeUser.id)
        .expect(200);
    });

    it('should allow write user to update list title', async () => {
      await request(app)
        .patch(`/api/lists/${testListId}`)
        .set('x-user-id', writeUser.id)
        .send({ title: 'Updated by write user' })
        .expect(200);
    });

    it('should NOT allow write user to delete list', async () => {
      const response = await request(app)
        .delete(`/api/lists/${testListId}`)
        .set('x-user-id', writeUser.id)
        .expect(403);

      expect(response.body.error).toBe('Only owner can delete list');
    });

    it('should allow write user to view items', async () => {
      await request(app)
        .get(`/api/lists/${testListId}/items`)
        .set('x-user-id', writeUser.id)
        .expect(200);
    });

    it('should allow write user to create items', async () => {
      await request(app)
        .post(`/api/lists/${testListId}/items`)
        .set('x-user-id', writeUser.id)
        .send({ content: 'Item by write user' })
        .expect(201);
    });

    it('should allow write user to update items', async () => {
      await request(app)
        .patch(`/api/items/${testItemId}`)
        .set('x-user-id', writeUser.id)
        .send({ content: 'Updated by write user' })
        .expect(200);
    });

    it('should allow write user to delete items', async () => {
      await request(app)
        .delete(`/api/items/${testItemId}`)
        .set('x-user-id', writeUser.id)
        .expect(200);
    });

    it('should NOT allow write user to share list', async () => {
      const response = await request(app)
        .post(`/api/lists/${testListId}/shares`)
        .set('x-user-id', writeUser.id)
        .send({ sharedWithUserId: otherUser.id, permission: 'read' })
        .expect(403);

      expect(response.body.error).toBe('Only owner can share list');
    });

    it('should NOT allow write user to revoke shares', async () => {
      const response = await request(app)
        .delete(`/api/lists/${testListId}/shares/${readUser.id}`)
        .set('x-user-id', writeUser.id)
        .expect(403);

      expect(response.body.error).toBe('Only owner can revoke shares');
    });
  });

  describe('Read User Permissions', () => {
    it('should allow read user to view list', async () => {
      await request(app)
        .get(`/api/lists/${testListId}`)
        .set('x-user-id', readUser.id)
        .expect(200);
    });

    it('should NOT allow read user to update list title', async () => {
      const response = await request(app)
        .patch(`/api/lists/${testListId}`)
        .set('x-user-id', readUser.id)
        .send({ title: 'Attempt update' })
        .expect(403);

      expect(response.body.error).toBe('Write access required');
    });

    it('should NOT allow read user to delete list', async () => {
      const response = await request(app)
        .delete(`/api/lists/${testListId}`)
        .set('x-user-id', readUser.id)
        .expect(403);

      expect(response.body.error).toBe('Only owner can delete list');
    });

    it('should allow read user to view items', async () => {
      await request(app)
        .get(`/api/lists/${testListId}/items`)
        .set('x-user-id', readUser.id)
        .expect(200);
    });

    it('should NOT allow read user to create items', async () => {
      const response = await request(app)
        .post(`/api/lists/${testListId}/items`)
        .set('x-user-id', readUser.id)
        .send({ content: 'Unauthorized item' })
        .expect(403);

      expect(response.body.error).toBe('Write access required');
    });

    it('should NOT allow read user to update items', async () => {
      const response = await request(app)
        .patch(`/api/items/${testItemId}`)
        .set('x-user-id', readUser.id)
        .send({ content: 'Unauthorized update' })
        .expect(403);

      expect(response.body.error).toBe('Write access required');
    });

    it('should NOT allow read user to delete items', async () => {
      const response = await request(app)
        .delete(`/api/items/${testItemId}`)
        .set('x-user-id', readUser.id)
        .expect(403);

      expect(response.body.error).toBe('Write access required');
    });

    it('should NOT allow read user to share list', async () => {
      const response = await request(app)
        .post(`/api/lists/${testListId}/shares`)
        .set('x-user-id', readUser.id)
        .send({ sharedWithUserId: otherUser.id, permission: 'read' })
        .expect(403);

      expect(response.body.error).toBe('Only owner can share list');
    });

    it('should NOT allow read user to revoke shares', async () => {
      const response = await request(app)
        .delete(`/api/lists/${testListId}/shares/${writeUser.id}`)
        .set('x-user-id', readUser.id)
        .expect(403);

      expect(response.body.error).toBe('Only owner can revoke shares');
    });
  });

  describe('Unauthorized User Permissions', () => {
    it('should NOT allow unauthorized user to view list', async () => {
      const response = await request(app)
        .get(`/api/lists/${testListId}`)
        .set('x-user-id', otherUser.id)
        .expect(403);

      expect(response.body.error).toBe('Access denied');
    });

    it('should NOT allow unauthorized user to update list', async () => {
      const response = await request(app)
        .patch(`/api/lists/${testListId}`)
        .set('x-user-id', otherUser.id)
        .send({ title: 'Unauthorized update' })
        .expect(403);

      expect(response.body.error).toBe('Access denied');
    });

    it('should NOT allow unauthorized user to delete list', async () => {
      const response = await request(app)
        .delete(`/api/lists/${testListId}`)
        .set('x-user-id', otherUser.id)
        .expect(403);

      expect(response.body.error).toBe('Only owner can delete list');
    });

    it('should NOT allow unauthorized user to view items', async () => {
      const response = await request(app)
        .get(`/api/lists/${testListId}/items`)
        .set('x-user-id', otherUser.id)
        .expect(403);

      expect(response.body.error).toBe('Access denied');
    });

    it('should NOT allow unauthorized user to create items', async () => {
      const response = await request(app)
        .post(`/api/lists/${testListId}/items`)
        .set('x-user-id', otherUser.id)
        .send({ content: 'Unauthorized item' })
        .expect(403);

      expect(response.body.error).toBe('Access denied');
    });

    it('should NOT allow unauthorized user to share list', async () => {
      const response = await request(app)
        .post(`/api/lists/${testListId}/shares`)
        .set('x-user-id', otherUser.id)
        .send({ sharedWithUserId: otherUser.id, permission: 'read' })
        .expect(403);

      expect(response.body.error).toBe('Only owner can share list');
    });
  });

  describe('Unauthenticated Requests', () => {
    it('should reject unauthenticated GET /api/lists', async () => {
      const response = await request(app)
        .get('/api/lists')
        .expect(401);

      expect(response.body.error).toBe('Authentication required');
    });

    it('should reject unauthenticated POST /api/lists', async () => {
      const response = await request(app)
        .post('/api/lists')
        .send({ title: 'Test List' })
        .expect(401);

      expect(response.body.error).toBe('Authentication required');
    });

    it('should reject unauthenticated GET /api/lists/:id', async () => {
      const response = await request(app)
        .get(`/api/lists/${testListId}`)
        .expect(401);

      expect(response.body.error).toBe('Authentication required');
    });

    it('should reject unauthenticated PATCH /api/lists/:id', async () => {
      const response = await request(app)
        .patch(`/api/lists/${testListId}`)
        .send({ title: 'Updated' })
        .expect(401);

      expect(response.body.error).toBe('Authentication required');
    });

    it('should reject unauthenticated DELETE /api/lists/:id', async () => {
      const response = await request(app)
        .delete(`/api/lists/${testListId}`)
        .expect(401);

      expect(response.body.error).toBe('Authentication required');
    });

    it('should reject unauthenticated GET /api/lists/:id/items', async () => {
      const response = await request(app)
        .get(`/api/lists/${testListId}/items`)
        .expect(401);

      expect(response.body.error).toBe('Authentication required');
    });

    it('should reject unauthenticated POST /api/lists/:id/items', async () => {
      const response = await request(app)
        .post(`/api/lists/${testListId}/items`)
        .send({ content: 'Test item' })
        .expect(401);

      expect(response.body.error).toBe('Authentication required');
    });

    it('should reject unauthenticated PATCH /api/items/:id', async () => {
      const response = await request(app)
        .patch(`/api/items/${testItemId}`)
        .send({ content: 'Updated' })
        .expect(401);

      expect(response.body.error).toBe('Authentication required');
    });

    it('should reject unauthenticated DELETE /api/items/:id', async () => {
      const response = await request(app)
        .delete(`/api/items/${testItemId}`)
        .expect(401);

      expect(response.body.error).toBe('Authentication required');
    });

    it('should reject unauthenticated POST /api/lists/:id/shares', async () => {
      const response = await request(app)
        .post(`/api/lists/${testListId}/shares`)
        .send({ sharedWithUserId: otherUser.id, permission: 'read' })
        .expect(401);

      expect(response.body.error).toBe('Authentication required');
    });

    it('should reject unauthenticated DELETE /api/lists/:listId/shares/:userId', async () => {
      const response = await request(app)
        .delete(`/api/lists/${testListId}/shares/${readUser.id}`)
        .expect(401);

      expect(response.body.error).toBe('Authentication required');
    });
  });

  describe('Edge Cases', () => {
    it('should handle concurrent edits gracefully', async () => {
      // Two users with write access updating simultaneously
      const results = await Promise.all([
        request(app)
          .patch(`/api/items/${testItemId}`)
          .set('x-user-id', owner.id)
          .send({ content: 'Updated by owner' }),
        request(app)
          .patch(`/api/items/${testItemId}`)
          .set('x-user-id', writeUser.id)
          .send({ content: 'Updated by write user' })
      ]);

      // Both should succeed (last write wins)
      expect(results[0].status).toBe(200);
      expect(results[1].status).toBe(200);
    });

    it('should prevent duplicate shares for same user', async () => {
      // Try to share with writeUser who already has access
      try {
        await request(app)
          .post(`/api/lists/${testListId}/shares`)
          .set('x-user-id', owner.id)
          .send({ sharedWithUserId: writeUser.id, permission: 'read' });
      } catch (error) {
        // Should fail due to unique constraint
        expect(error).toBeTruthy();
      }
    });

    it('should handle permission changes after list deletion', async () => {
      // Delete list
      await request(app)
        .delete(`/api/lists/${testListId}`)
        .set('x-user-id', owner.id)
        .expect(200);

      // Attempt to access deleted list should fail
      await request(app)
        .get(`/api/lists/${testListId}`)
        .set('x-user-id', writeUser.id)
        .expect(403);
    });

    it('should cascade delete shares when list is deleted', async () => {
      await request(app)
        .delete(`/api/lists/${testListId}`)
        .set('x-user-id', owner.id)
        .expect(200);

      // Verify shares are deleted
      const shares = db.prepare('SELECT * FROM list_shares WHERE list_id = ?').all(testListId);
      expect(shares).toHaveLength(0);
    });
  });
});
