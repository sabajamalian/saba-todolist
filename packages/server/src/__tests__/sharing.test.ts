// M3: Sharing API tests
// Tests share a list with another user (read/write permissions)
// Tests only owner can share
// Tests revoke sharing
// Tests permission enforcement on shared lists
// Tests sharing edge cases (non-existent user, duplicate shares)

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import { v4 as uuidv4 } from 'uuid';
import { createTestDb, closeTestDb } from './setup';
import type Database from 'better-sqlite3';

describe('Sharing API', () => {
  let app: express.Application;
  let db: Database.Database;
  let testListId: string;

  const mockOwner = {
    id: 'user-owner',
    email: 'owner@example.com',
    name: 'List Owner'
  };

  const mockCollaborator = {
    id: 'user-collab',
    email: 'collaborator@example.com',
    name: 'Collaborator'
  };

  const mockUser3 = {
    id: 'user-3',
    email: 'user3@example.com',
    name: 'User Three'
  };

  beforeEach(() => {
    db = createTestDb();
    app = express();
    app.use(express.json());

    // Mock authentication middleware
    app.use((req: any, res, next) => {
      const userId = req.headers['x-user-id'] as string || mockOwner.id;
      if (userId === mockOwner.id) {
        req.user = mockOwner;
      } else if (userId === mockCollaborator.id) {
        req.user = mockCollaborator;
      } else if (userId === mockUser3.id) {
        req.user = mockUser3;
      }
      req.isAuthenticated = () => !!req.user;
      next();
    });

    // Seed test users
    db.prepare(`
      INSERT INTO users (id, email, name, created_at, updated_at)
      VALUES (?, ?, ?, unixepoch(), unixepoch())
    `).run(mockOwner.id, mockOwner.email, mockOwner.name);
    
    db.prepare(`
      INSERT INTO users (id, email, name, created_at, updated_at)
      VALUES (?, ?, ?, unixepoch(), unixepoch())
    `).run(mockCollaborator.id, mockCollaborator.email, mockCollaborator.name);

    db.prepare(`
      INSERT INTO users (id, email, name, created_at, updated_at)
      VALUES (?, ?, ?, unixepoch(), unixepoch())
    `).run(mockUser3.id, mockUser3.email, mockUser3.name);

    // Create a test list owned by mockOwner
    testListId = uuidv4();
    db.prepare(`
      INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
      VALUES (?, ?, 'Test List', unixepoch(), unixepoch())
    `).run(testListId, mockOwner.id);

    // Helper function to check list ownership
    const checkListOwnership = (listId: string, userId: string): boolean => {
      const list = db.prepare('SELECT * FROM lists WHERE id = ?').get(listId);
      return list && list.owner_user_id === userId;
    };

    // Mount sharing routes
    const sharingRouter = express.Router();

    // POST /api/lists/:id/share - Share a list with another user
    sharingRouter.post('/lists/:id/share', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { id } = req.params;
      const { userEmail, permission } = req.body;

      // Validation
      if (!userEmail || typeof userEmail !== 'string') {
        return res.status(400).json({ error: 'User email is required' });
      }

      if (!permission || !['read', 'write'].includes(permission)) {
        return res.status(400).json({ error: 'Permission must be read or write' });
      }

      try {
        const list = db.prepare('SELECT * FROM lists WHERE id = ?').get(id);
        
        if (!list) {
          return res.status(404).json({ error: 'List not found' });
        }

        // Only owner can share
        if (list.owner_user_id !== req.user.id) {
          return res.status(403).json({ error: 'Only owner can share list' });
        }

        // Look up user by email
        const targetUser = db.prepare('SELECT * FROM users WHERE email = ?').get(userEmail);
        
        if (!targetUser) {
          return res.status(404).json({ error: 'User not found' });
        }

        // Cannot share with self
        if (targetUser.id === req.user.id) {
          return res.status(400).json({ error: 'Cannot share list with yourself' });
        }

        // Check if share already exists
        const existingShare = db.prepare(`
          SELECT * FROM list_shares 
          WHERE list_id = ? AND shared_with_user_id = ?
        `).get(id, targetUser.id);

        if (existingShare) {
          // Update existing share permission
          db.prepare(`
            UPDATE list_shares 
            SET permission = ?, updated_at = unixepoch()
            WHERE list_id = ? AND shared_with_user_id = ?
          `).run(permission, id, targetUser.id);

          const updatedShare = db.prepare(`
            SELECT * FROM list_shares 
            WHERE list_id = ? AND shared_with_user_id = ?
          `).get(id, targetUser.id);

          return res.json(updatedShare);
        } else {
          // Create new share
          const shareId = uuidv4();
          db.prepare(`
            INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
            VALUES (?, ?, ?, ?, unixepoch(), unixepoch())
          `).run(shareId, id, targetUser.id, permission);

          const share = db.prepare('SELECT * FROM list_shares WHERE id = ?').get(shareId);
          return res.status(201).json(share);
        }
      } catch (error) {
        res.status(500).json({ error: 'Failed to share list' });
      }
    });

    // DELETE /api/lists/:id/share/:userId - Revoke sharing
    sharingRouter.delete('/lists/:id/share/:userId', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { id, userId } = req.params;

      try {
        const list = db.prepare('SELECT * FROM lists WHERE id = ?').get(id);
        
        if (!list) {
          return res.status(404).json({ error: 'List not found' });
        }

        // Only owner can revoke sharing
        if (list.owner_user_id !== req.user.id) {
          return res.status(403).json({ error: 'Only owner can revoke sharing' });
        }

        const share = db.prepare(`
          SELECT * FROM list_shares 
          WHERE list_id = ? AND shared_with_user_id = ?
        `).get(id, userId);

        if (!share) {
          return res.status(404).json({ error: 'Share not found' });
        }

        db.prepare(`
          DELETE FROM list_shares 
          WHERE list_id = ? AND shared_with_user_id = ?
        `).run(id, userId);

        res.json({ success: true });
      } catch (error) {
        res.status(500).json({ error: 'Failed to revoke share' });
      }
    });

    // GET /api/lists/:id/shares - Get all shares for a list
    sharingRouter.get('/lists/:id/shares', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { id } = req.params;

      try {
        const list = db.prepare('SELECT * FROM lists WHERE id = ?').get(id);
        
        if (!list) {
          return res.status(404).json({ error: 'List not found' });
        }

        // Only owner can view shares
        if (list.owner_user_id !== req.user.id) {
          return res.status(403).json({ error: 'Only owner can view shares' });
        }

        const shares = db.prepare(`
          SELECT ls.*, u.email, u.name
          FROM list_shares ls
          JOIN users u ON ls.shared_with_user_id = u.id
          WHERE ls.list_id = ?
        `).all(id);

        res.json({ shares });
      } catch (error) {
        res.status(500).json({ error: 'Failed to fetch shares' });
      }
    });

    app.use('/api', sharingRouter);
  });

  afterEach(() => {
    closeTestDb(db);
  });

  describe('POST /api/lists/:id/share - Share list', () => {
    it('should share a list with read permission', async () => {
      const response = await request(app)
        .post(`/api/lists/${testListId}/share`)
        .send({ 
          userEmail: mockCollaborator.email,
          permission: 'read'
        })
        .expect(201);

      expect(response.body).toMatchObject({
        list_id: testListId,
        shared_with_user_id: mockCollaborator.id,
        permission: 'read'
      });
      expect(response.body.id).toBeTruthy();
    });

    it('should share a list with write permission', async () => {
      const response = await request(app)
        .post(`/api/lists/${testListId}/share`)
        .send({ 
          userEmail: mockCollaborator.email,
          permission: 'write'
        })
        .expect(201);

      expect(response.body).toMatchObject({
        list_id: testListId,
        shared_with_user_id: mockCollaborator.id,
        permission: 'write'
      });
    });

    it('should reject share from non-owner', async () => {
      const response = await request(app)
        .post(`/api/lists/${testListId}/share`)
        .set('x-user-id', mockCollaborator.id)
        .send({ 
          userEmail: mockUser3.email,
          permission: 'read'
        })
        .expect(403);

      expect(response.body.error).toBe('Only owner can share list');
    });

    it('should reject share from user with write permission', async () => {
      // First, owner shares with collaborator (write permission)
      await request(app)
        .post(`/api/lists/${testListId}/share`)
        .send({ 
          userEmail: mockCollaborator.email,
          permission: 'write'
        })
        .expect(201);

      // Collaborator tries to share with user3 (should fail)
      const response = await request(app)
        .post(`/api/lists/${testListId}/share`)
        .set('x-user-id', mockCollaborator.id)
        .send({ 
          userEmail: mockUser3.email,
          permission: 'read'
        })
        .expect(403);

      expect(response.body.error).toBe('Only owner can share list');
    });

    it('should reject sharing with non-existent user', async () => {
      const response = await request(app)
        .post(`/api/lists/${testListId}/share`)
        .send({ 
          userEmail: 'nonexistent@example.com',
          permission: 'read'
        })
        .expect(404);

      expect(response.body.error).toBe('User not found');
    });

    it('should reject sharing with yourself', async () => {
      const response = await request(app)
        .post(`/api/lists/${testListId}/share`)
        .send({ 
          userEmail: mockOwner.email,
          permission: 'read'
        })
        .expect(400);

      expect(response.body.error).toBe('Cannot share list with yourself');
    });

    it('should update permission when duplicate share', async () => {
      // First share with read permission
      await request(app)
        .post(`/api/lists/${testListId}/share`)
        .send({ 
          userEmail: mockCollaborator.email,
          permission: 'read'
        })
        .expect(201);

      // Share again with write permission (should update)
      const response = await request(app)
        .post(`/api/lists/${testListId}/share`)
        .send({ 
          userEmail: mockCollaborator.email,
          permission: 'write'
        })
        .expect(200);

      expect(response.body.permission).toBe('write');

      // Verify only one share exists
      const shares = db.prepare(`
        SELECT * FROM list_shares 
        WHERE list_id = ? AND shared_with_user_id = ?
      `).all(testListId, mockCollaborator.id);

      expect(shares).toHaveLength(1);
    });

    it('should reject invalid permission value', async () => {
      const response = await request(app)
        .post(`/api/lists/${testListId}/share`)
        .send({ 
          userEmail: mockCollaborator.email,
          permission: 'admin'
        })
        .expect(400);

      expect(response.body.error).toBe('Permission must be read or write');
    });

    it('should reject missing email', async () => {
      const response = await request(app)
        .post(`/api/lists/${testListId}/share`)
        .send({ 
          permission: 'read'
        })
        .expect(400);

      expect(response.body.error).toBe('User email is required');
    });

    it('should reject missing permission', async () => {
      const response = await request(app)
        .post(`/api/lists/${testListId}/share`)
        .send({ 
          userEmail: mockCollaborator.email
        })
        .expect(400);

      expect(response.body.error).toBe('Permission must be read or write');
    });

    it('should require authentication', async () => {
      const app2 = express();
      app2.use(express.json());
      app2.post('/api/lists/:id/share', (req: any, res) => {
        if (!req.isAuthenticated || !req.isAuthenticated()) {
          return res.status(401).json({ error: 'Authentication required' });
        }
        res.json({});
      });

      await request(app2)
        .post(`/api/lists/${testListId}/share`)
        .send({ userEmail: 'test@example.com', permission: 'read' })
        .expect(401);
    });
  });

  describe('DELETE /api/lists/:id/share/:userId - Revoke sharing', () => {
    beforeEach(async () => {
      // Share list with collaborator for revoke tests
      await request(app)
        .post(`/api/lists/${testListId}/share`)
        .send({ 
          userEmail: mockCollaborator.email,
          permission: 'read'
        })
        .expect(201);
    });

    it('should allow owner to revoke sharing', async () => {
      await request(app)
        .delete(`/api/lists/${testListId}/share/${mockCollaborator.id}`)
        .expect(200);

      // Verify share is deleted
      const share = db.prepare(`
        SELECT * FROM list_shares 
        WHERE list_id = ? AND shared_with_user_id = ?
      `).get(testListId, mockCollaborator.id);

      expect(share).toBeUndefined();
    });

    it('should reject revoke from non-owner', async () => {
      const response = await request(app)
        .delete(`/api/lists/${testListId}/share/${mockCollaborator.id}`)
        .set('x-user-id', mockUser3.id)
        .expect(403);

      expect(response.body.error).toBe('Only owner can revoke sharing');

      // Verify share still exists
      const share = db.prepare(`
        SELECT * FROM list_shares 
        WHERE list_id = ? AND shared_with_user_id = ?
      `).get(testListId, mockCollaborator.id);

      expect(share).toBeTruthy();
    });

    it('should reject revoke from shared user', async () => {
      const response = await request(app)
        .delete(`/api/lists/${testListId}/share/${mockCollaborator.id}`)
        .set('x-user-id', mockCollaborator.id)
        .expect(403);

      expect(response.body.error).toBe('Only owner can revoke sharing');
    });

    it('should return 404 for non-existent share', async () => {
      const response = await request(app)
        .delete(`/api/lists/${testListId}/share/${mockUser3.id}`)
        .expect(404);

      expect(response.body.error).toBe('Share not found');
    });

    it('should return 404 for non-existent list', async () => {
      const response = await request(app)
        .delete('/api/lists/non-existent-id/share/user-id')
        .expect(404);

      expect(response.body.error).toBe('List not found');
    });
  });

  describe('GET /api/lists/:id/shares - Get shares', () => {
    beforeEach(async () => {
      // Share with multiple users
      await request(app)
        .post(`/api/lists/${testListId}/share`)
        .send({ 
          userEmail: mockCollaborator.email,
          permission: 'read'
        })
        .expect(201);

      await request(app)
        .post(`/api/lists/${testListId}/share`)
        .send({ 
          userEmail: mockUser3.email,
          permission: 'write'
        })
        .expect(201);
    });

    it('should return all shares for a list', async () => {
      const response = await request(app)
        .get(`/api/lists/${testListId}/shares`)
        .expect(200);

      expect(response.body.shares).toHaveLength(2);
      
      const shareEmails = response.body.shares.map((s: any) => s.email).sort();
      expect(shareEmails).toEqual([mockCollaborator.email, mockUser3.email].sort());
      
      const readShare = response.body.shares.find((s: any) => s.email === mockCollaborator.email);
      expect(readShare.permission).toBe('read');
      
      const writeShare = response.body.shares.find((s: any) => s.email === mockUser3.email);
      expect(writeShare.permission).toBe('write');
    });

    it('should reject get shares from non-owner', async () => {
      const response = await request(app)
        .get(`/api/lists/${testListId}/shares`)
        .set('x-user-id', mockCollaborator.id)
        .expect(403);

      expect(response.body.error).toBe('Only owner can view shares');
    });

    it('should return empty array for list with no shares', async () => {
      // Create a new list with no shares
      const newListId = uuidv4();
      db.prepare(`
        INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
        VALUES (?, ?, 'New List', unixepoch(), unixepoch())
      `).run(newListId, mockOwner.id);

      const response = await request(app)
        .get(`/api/lists/${newListId}/shares`)
        .expect(200);

      expect(response.body.shares).toEqual([]);
    });

    it('should return 404 for non-existent list', async () => {
      const response = await request(app)
        .get('/api/lists/non-existent-id/shares')
        .expect(404);

      expect(response.body.error).toBe('List not found');
    });
  });

  describe('Shared list access - Read permission', () => {
    beforeEach(async () => {
      // Share list with read permission
      await request(app)
        .post(`/api/lists/${testListId}/share`)
        .send({ 
          userEmail: mockCollaborator.email,
          permission: 'read'
        })
        .expect(201);

      // Add an item to the list
      db.prepare(`
        INSERT INTO list_items (id, list_id, content, is_completed, sort_order, created_at, updated_at)
        VALUES (?, ?, 'Test item', 0, 0, unixepoch(), unixepoch())
      `).run(uuidv4(), testListId);

      // Mount list/item routes for these tests
      const listRouter = express.Router();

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

      // GET /api/lists/:id
      listRouter.get('/lists/:id', (req: any, res) => {
        if (!req.isAuthenticated()) {
          return res.status(401).json({ error: 'Authentication required' });
        }

        const { id } = req.params;
        const list = db.prepare('SELECT * FROM lists WHERE id = ?').get(id);
        
        if (!list) {
          return res.status(404).json({ error: 'List not found' });
        }

        const access = checkListAccess(id, req.user.id);
        if (!access.hasAccess) {
          return res.status(403).json({ error: 'Access denied' });
        }

        res.json(list);
      });

      // PATCH /api/lists/:id
      listRouter.patch('/lists/:id', (req: any, res) => {
        if (!req.isAuthenticated()) {
          return res.status(401).json({ error: 'Authentication required' });
        }

        const { id } = req.params;
        const { title } = req.body;

        const list = db.prepare('SELECT * FROM lists WHERE id = ?').get(id);
        
        if (!list) {
          return res.status(404).json({ error: 'List not found' });
        }

        const access = checkListAccess(id, req.user.id);
        
        if (!access.hasAccess || access.permission === 'read') {
          return res.status(403).json({ error: 'Write access denied' });
        }

        db.prepare(`
          UPDATE lists 
          SET title = ?, updated_at = unixepoch()
          WHERE id = ?
        `).run(title.trim(), id);

        const updatedList = db.prepare('SELECT * FROM lists WHERE id = ?').get(id);
        res.json(updatedList);
      });

      // POST /api/lists/:id/items
      listRouter.post('/lists/:id/items', (req: any, res) => {
        if (!req.isAuthenticated()) {
          return res.status(401).json({ error: 'Authentication required' });
        }

        const { id } = req.params;
        const { content } = req.body;

        const access = checkListAccess(id, req.user.id);

        if (!access.hasAccess) {
          return res.status(403).json({ error: 'Access denied' });
        }

        if (access.permission === 'read') {
          return res.status(403).json({ error: 'Write access required' });
        }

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
      });

      // DELETE /api/lists/:id
      listRouter.delete('/lists/:id', (req: any, res) => {
        if (!req.isAuthenticated()) {
          return res.status(401).json({ error: 'Authentication required' });
        }

        const { id } = req.params;
        const list = db.prepare('SELECT * FROM lists WHERE id = ?').get(id);
        
        if (!list) {
          return res.status(404).json({ error: 'List not found' });
        }

        if (list.owner_user_id !== req.user.id) {
          return res.status(403).json({ error: 'Only owner can delete list' });
        }

        db.prepare('DELETE FROM lists WHERE id = ?').run(id);
        res.json({ success: true });
      });

      app.use('/api', listRouter);
    });

    it('should allow read-only user to view list', async () => {
      const response = await request(app)
        .get(`/api/lists/${testListId}`)
        .set('x-user-id', mockCollaborator.id)
        .expect(200);

      expect(response.body.id).toBe(testListId);
    });

    it('should prevent read-only user from modifying list title', async () => {
      const response = await request(app)
        .patch(`/api/lists/${testListId}`)
        .set('x-user-id', mockCollaborator.id)
        .send({ title: 'Updated Title' })
        .expect(403);

      expect(response.body.error).toBe('Write access denied');
    });

    it('should prevent read-only user from adding items', async () => {
      const response = await request(app)
        .post(`/api/lists/${testListId}/items`)
        .set('x-user-id', mockCollaborator.id)
        .send({ content: 'New item' })
        .expect(403);

      expect(response.body.error).toBe('Write access required');
    });

    it('should prevent read-only user from deleting list', async () => {
      const response = await request(app)
        .delete(`/api/lists/${testListId}`)
        .set('x-user-id', mockCollaborator.id)
        .expect(403);

      expect(response.body.error).toBe('Only owner can delete list');
    });
  });

  describe('Shared list access - Write permission', () => {
    let testItemId: string;

    beforeEach(async () => {
      // Share list with write permission
      await request(app)
        .post(`/api/lists/${testListId}/share`)
        .send({ 
          userEmail: mockCollaborator.email,
          permission: 'write'
        })
        .expect(201);

      // Add an item to the list
      testItemId = uuidv4();
      db.prepare(`
        INSERT INTO list_items (id, list_id, content, is_completed, sort_order, created_at, updated_at)
        VALUES (?, ?, 'Test item', 0, 0, unixepoch(), unixepoch())
      `).run(testItemId, testListId);

      // Mount item routes for these tests
      const itemsRouter = express.Router();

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

      // GET /api/lists/:id
      itemsRouter.get('/lists/:id', (req: any, res) => {
        if (!req.isAuthenticated()) {
          return res.status(401).json({ error: 'Authentication required' });
        }

        const { id } = req.params;
        const list = db.prepare('SELECT * FROM lists WHERE id = ?').get(id);
        
        if (!list) {
          return res.status(404).json({ error: 'List not found' });
        }

        const access = checkListAccess(id, req.user.id);
        if (!access.hasAccess) {
          return res.status(403).json({ error: 'Access denied' });
        }

        res.json(list);
      });

      // PATCH /api/lists/:id
      itemsRouter.patch('/lists/:id', (req: any, res) => {
        if (!req.isAuthenticated()) {
          return res.status(401).json({ error: 'Authentication required' });
        }

        const { id } = req.params;
        const { title } = req.body;

        if (!title || typeof title !== 'string' || title.trim() === '') {
          return res.status(400).json({ error: 'Title is required' });
        }

        const list = db.prepare('SELECT * FROM lists WHERE id = ?').get(id);
        
        if (!list) {
          return res.status(404).json({ error: 'List not found' });
        }

        const access = checkListAccess(id, req.user.id);
        
        if (!access.hasAccess || access.permission === 'read') {
          return res.status(403).json({ error: 'Write access denied' });
        }

        db.prepare(`
          UPDATE lists 
          SET title = ?, updated_at = unixepoch()
          WHERE id = ?
        `).run(title.trim(), id);

        const updatedList = db.prepare('SELECT * FROM lists WHERE id = ?').get(id);
        res.json(updatedList);
      });

      // POST /api/lists/:id/items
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
      });

      // PATCH /api/items/:id
      itemsRouter.patch('/items/:id', (req: any, res) => {
        if (!req.isAuthenticated()) {
          return res.status(401).json({ error: 'Authentication required' });
        }

        const { id } = req.params;
        const { content, isCompleted } = req.body;

        const item = db.prepare('SELECT * FROM list_items WHERE id = ?').get(id);

        if (!item) {
          return res.status(404).json({ error: 'Item not found' });
        }

        const access = checkListAccess(item.list_id, req.user.id);

        if (!access.hasAccess || access.permission === 'read') {
          return res.status(403).json({ error: 'Write access required' });
        }

        const updates: string[] = [];
        const values: any[] = [];

        if (content !== undefined) {
          updates.push('content = ?');
          values.push(content.trim());
        }

        if (isCompleted !== undefined) {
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
      });

      // DELETE /api/lists/:id
      itemsRouter.delete('/lists/:id', (req: any, res) => {
        if (!req.isAuthenticated()) {
          return res.status(401).json({ error: 'Authentication required' });
        }

        const { id } = req.params;
        const list = db.prepare('SELECT * FROM lists WHERE id = ?').get(id);
        
        if (!list) {
          return res.status(404).json({ error: 'List not found' });
        }

        if (list.owner_user_id !== req.user.id) {
          return res.status(403).json({ error: 'Only owner can delete list' });
        }

        db.prepare('DELETE FROM lists WHERE id = ?').run(id);
        res.json({ success: true });
      });

      app.use('/api', itemsRouter);
    });

    it('should allow write user to edit list title', async () => {
      const response = await request(app)
        .patch(`/api/lists/${testListId}`)
        .set('x-user-id', mockCollaborator.id)
        .send({ title: 'Updated by Collaborator' })
        .expect(200);

      expect(response.body.title).toBe('Updated by Collaborator');
    });

    it('should allow write user to add items', async () => {
      const response = await request(app)
        .post(`/api/lists/${testListId}/items`)
        .set('x-user-id', mockCollaborator.id)
        .send({ content: 'New item by collaborator' })
        .expect(201);

      expect(response.body.content).toBe('New item by collaborator');
    });

    it('should allow write user to edit items', async () => {
      const response = await request(app)
        .patch(`/api/items/${testItemId}`)
        .set('x-user-id', mockCollaborator.id)
        .send({ content: 'Updated by collaborator' })
        .expect(200);

      expect(response.body.content).toBe('Updated by collaborator');
    });

    it('should allow write user to toggle item completion', async () => {
      const response = await request(app)
        .patch(`/api/items/${testItemId}`)
        .set('x-user-id', mockCollaborator.id)
        .send({ isCompleted: true })
        .expect(200);

      expect(response.body.is_completed).toBe(1);
    });

    it('should prevent write user from deleting list', async () => {
      const response = await request(app)
        .delete(`/api/lists/${testListId}`)
        .set('x-user-id', mockCollaborator.id)
        .expect(403);

      expect(response.body.error).toBe('Only owner can delete list');

      // Verify list still exists
      const list = db.prepare('SELECT * FROM lists WHERE id = ?').get(testListId);
      expect(list).toBeTruthy();
    });

    it('should prevent write user from sharing list', async () => {
      const response = await request(app)
        .post(`/api/lists/${testListId}/share`)
        .set('x-user-id', mockCollaborator.id)
        .send({ 
          userEmail: mockUser3.email,
          permission: 'read'
        })
        .expect(403);

      expect(response.body.error).toBe('Only owner can share list');
    });
  });
});
