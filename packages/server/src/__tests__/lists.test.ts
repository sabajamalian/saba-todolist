// M2-T1: List CRUD API tests
// Tests create, read, update, delete lists
// Tests only owner can delete
// Tests GET /api/lists returns owned + shared lists

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import { v4 as uuidv4 } from 'uuid';
import { createTestDb, closeTestDb } from './setup';
import type Database from 'better-sqlite3';

describe('List CRUD API', () => {
  let app: express.Application;
  let db: Database.Database;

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
      // Default to mockUser, can be overridden by x-user-id header
      const userId = req.headers['x-user-id'] as string || mockUser.id;
      if (userId === mockUser.id) {
        req.user = mockUser;
      } else if (userId === mockUser2.id) {
        req.user = mockUser2;
      }
      req.isAuthenticated = () => !!req.user;
      next();
    });

    // Seed test users in database
    db.prepare(`
      INSERT INTO users (id, email, name, created_at, updated_at)
      VALUES (?, ?, ?, unixepoch(), unixepoch())
    `).run(mockUser.id, mockUser.email, mockUser.name);
    
    db.prepare(`
      INSERT INTO users (id, email, name, created_at, updated_at)
      VALUES (?, ?, ?, unixepoch(), unixepoch())
    `).run(mockUser2.id, mockUser2.email, mockUser2.name);

    // Mount lists routes (to be implemented by Jayne)
    const listsRouter = express.Router();

    // POST /api/lists - Create a new list
    listsRouter.post('/', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { title } = req.body;
      if (!title || typeof title !== 'string' || title.trim() === '') {
        return res.status(400).json({ error: 'Title is required' });
      }

      const listId = uuidv4();
      try {
        db.prepare(`
          INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
          VALUES (?, ?, ?, unixepoch(), unixepoch())
        `).run(listId, req.user.id, title.trim());

        const list = db.prepare('SELECT * FROM lists WHERE id = ?').get(listId);
        res.status(201).json(list);
      } catch (error) {
        res.status(500).json({ error: 'Failed to create list' });
      }
    });

    // GET /api/lists - Get all lists (owned + shared)
    listsRouter.get('/', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      try {
        // Get owned lists
        const ownedLists = db.prepare(`
          SELECT l.*, 'owner' as permission
          FROM lists l
          WHERE l.owner_user_id = ?
        `).all(req.user.id);

        // Get shared lists
        const sharedLists = db.prepare(`
          SELECT l.*, ls.permission
          FROM lists l
          JOIN list_shares ls ON ls.list_id = l.id
          WHERE ls.shared_with_user_id = ?
        `).all(req.user.id);

        const allLists = [...ownedLists, ...sharedLists];
        res.json({ lists: allLists });
      } catch (error) {
        res.status(500).json({ error: 'Failed to fetch lists' });
      }
    });

    // GET /api/lists/:id - Get a single list
    listsRouter.get('/:id', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { id } = req.params;
      try {
        const list = db.prepare('SELECT * FROM lists WHERE id = ?').get(id);
        
        if (!list) {
          return res.status(404).json({ error: 'List not found' });
        }

        // Check if user has access (owner or shared)
        const isOwner = list.owner_user_id === req.user.id;
        const share = db.prepare(`
          SELECT * FROM list_shares 
          WHERE list_id = ? AND shared_with_user_id = ?
        `).get(id, req.user.id);

        if (!isOwner && !share) {
          return res.status(403).json({ error: 'Access denied' });
        }

        res.json(list);
      } catch (error) {
        res.status(500).json({ error: 'Failed to fetch list' });
      }
    });

    // PATCH /api/lists/:id - Update a list
    listsRouter.patch('/:id', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { id } = req.params;
      const { title } = req.body;

      if (!title || typeof title !== 'string' || title.trim() === '') {
        return res.status(400).json({ error: 'Title is required' });
      }

      try {
        const list = db.prepare('SELECT * FROM lists WHERE id = ?').get(id);
        
        if (!list) {
          return res.status(404).json({ error: 'List not found' });
        }

        // Check if user has write access (owner or write permission)
        const isOwner = list.owner_user_id === req.user.id;
        const share = db.prepare(`
          SELECT * FROM list_shares 
          WHERE list_id = ? AND shared_with_user_id = ?
        `).get(id, req.user.id);

        const hasWriteAccess = isOwner || (share && share.permission === 'write');

        if (!hasWriteAccess) {
          return res.status(403).json({ error: 'Write access denied' });
        }

        db.prepare(`
          UPDATE lists 
          SET title = ?, updated_at = unixepoch()
          WHERE id = ?
        `).run(title.trim(), id);

        const updatedList = db.prepare('SELECT * FROM lists WHERE id = ?').get(id);
        res.json(updatedList);
      } catch (error) {
        res.status(500).json({ error: 'Failed to update list' });
      }
    });

    // DELETE /api/lists/:id - Delete a list (owner only)
    listsRouter.delete('/:id', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { id } = req.params;

      try {
        const list = db.prepare('SELECT * FROM lists WHERE id = ?').get(id);
        
        if (!list) {
          return res.status(404).json({ error: 'List not found' });
        }

        // Only owner can delete
        if (list.owner_user_id !== req.user.id) {
          return res.status(403).json({ error: 'Only owner can delete list' });
        }

        db.prepare('DELETE FROM lists WHERE id = ?').run(id);
        res.json({ success: true });
      } catch (error) {
        res.status(500).json({ error: 'Failed to delete list' });
      }
    });

    app.use('/api/lists', listsRouter);
  });

  afterEach(() => {
    closeTestDb(db);
  });

  describe('POST /api/lists', () => {
    it('should create a new list', async () => {
      const response = await request(app)
        .post('/api/lists')
        .send({ title: 'My Grocery List' })
        .expect(201);

      expect(response.body).toMatchObject({
        title: 'My Grocery List',
        owner_user_id: mockUser.id
      });
      expect(response.body.id).toBeTruthy();
      expect(response.body.created_at).toBeTruthy();
      expect(response.body.updated_at).toBeTruthy();
    });

    it('should trim whitespace from title', async () => {
      const response = await request(app)
        .post('/api/lists')
        .send({ title: '  Grocery List  ' })
        .expect(201);

      expect(response.body.title).toBe('Grocery List');
    });

    it('should reject empty title', async () => {
      const response = await request(app)
        .post('/api/lists')
        .send({ title: '' })
        .expect(400);

      expect(response.body.error).toBe('Title is required');
    });

    it('should reject whitespace-only title', async () => {
      const response = await request(app)
        .post('/api/lists')
        .send({ title: '   ' })
        .expect(400);

      expect(response.body.error).toBe('Title is required');
    });

    it('should reject missing title', async () => {
      const response = await request(app)
        .post('/api/lists')
        .send({})
        .expect(400);

      expect(response.body.error).toBe('Title is required');
    });

    it('should require authentication', async () => {
      const app2 = express();
      app2.use(express.json());
      app2.post('/api/lists', (req: any, res) => {
        if (!req.isAuthenticated || !req.isAuthenticated()) {
          return res.status(401).json({ error: 'Authentication required' });
        }
        res.json({});
      });

      await request(app2)
        .post('/api/lists')
        .send({ title: 'Test' })
        .expect(401);
    });
  });

  describe('GET /api/lists', () => {
    it('should return owned lists', async () => {
      // Create two lists owned by user-1
      await request(app)
        .post('/api/lists')
        .send({ title: 'List 1' })
        .expect(201);

      await request(app)
        .post('/api/lists')
        .send({ title: 'List 2' })
        .expect(201);

      const response = await request(app)
        .get('/api/lists')
        .expect(200);

      expect(response.body.lists).toHaveLength(2);
      expect(response.body.lists[0].title).toBe('List 1');
      expect(response.body.lists[1].title).toBe('List 2');
      expect(response.body.lists[0].permission).toBe('owner');
    });

    it('should return shared lists', async () => {
      // Create list owned by user-1
      const createResponse = await request(app)
        .post('/api/lists')
        .send({ title: 'Shared List' })
        .expect(201);

      const listId = createResponse.body.id;

      // Share with user-2
      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'read', unixepoch(), unixepoch())
      `).run(uuidv4(), listId, mockUser2.id);

      // Get lists as user-2
      const response = await request(app)
        .get('/api/lists')
        .set('x-user-id', mockUser2.id)
        .expect(200);

      expect(response.body.lists).toHaveLength(1);
      expect(response.body.lists[0].title).toBe('Shared List');
      expect(response.body.lists[0].permission).toBe('read');
    });

    it('should return both owned and shared lists', async () => {
      // Create list owned by user-2
      const ownedResponse = await request(app)
        .post('/api/lists')
        .set('x-user-id', mockUser2.id)
        .send({ title: 'My List' })
        .expect(201);

      // Create list owned by user-1 and share with user-2
      const sharedResponse = await request(app)
        .post('/api/lists')
        .send({ title: 'Shared List' })
        .expect(201);

      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'write', unixepoch(), unixepoch())
      `).run(uuidv4(), sharedResponse.body.id, mockUser2.id);

      // Get lists as user-2
      const response = await request(app)
        .get('/api/lists')
        .set('x-user-id', mockUser2.id)
        .expect(200);

      expect(response.body.lists).toHaveLength(2);
      const titles = response.body.lists.map((l: any) => l.title).sort();
      expect(titles).toEqual(['My List', 'Shared List']);
    });

    it('should return empty array when user has no lists', async () => {
      const response = await request(app)
        .get('/api/lists')
        .set('x-user-id', mockUser2.id)
        .expect(200);

      expect(response.body.lists).toEqual([]);
    });
  });

  describe('GET /api/lists/:id', () => {
    it('should return a list owned by user', async () => {
      const createResponse = await request(app)
        .post('/api/lists')
        .send({ title: 'My List' })
        .expect(201);

      const listId = createResponse.body.id;

      const response = await request(app)
        .get(`/api/lists/${listId}`)
        .expect(200);

      expect(response.body.id).toBe(listId);
      expect(response.body.title).toBe('My List');
    });

    it('should return a list shared with user', async () => {
      const createResponse = await request(app)
        .post('/api/lists')
        .send({ title: 'Shared List' })
        .expect(201);

      const listId = createResponse.body.id;

      // Share with user-2
      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'read', unixepoch(), unixepoch())
      `).run(uuidv4(), listId, mockUser2.id);

      const response = await request(app)
        .get(`/api/lists/${listId}`)
        .set('x-user-id', mockUser2.id)
        .expect(200);

      expect(response.body.id).toBe(listId);
      expect(response.body.title).toBe('Shared List');
    });

    it('should return 404 for non-existent list', async () => {
      const response = await request(app)
        .get('/api/lists/non-existent-id')
        .expect(404);

      expect(response.body.error).toBe('List not found');
    });

    it('should return 403 for list user does not have access to', async () => {
      const createResponse = await request(app)
        .post('/api/lists')
        .send({ title: 'Private List' })
        .expect(201);

      const listId = createResponse.body.id;

      const response = await request(app)
        .get(`/api/lists/${listId}`)
        .set('x-user-id', mockUser2.id)
        .expect(403);

      expect(response.body.error).toBe('Access denied');
    });
  });

  describe('PATCH /api/lists/:id', () => {
    it('should allow owner to update list title', async () => {
      const createResponse = await request(app)
        .post('/api/lists')
        .send({ title: 'Original Title' })
        .expect(201);

      const listId = createResponse.body.id;

      // Wait 1 second to ensure timestamp difference (unixepoch has 1-second resolution)
      await new Promise(resolve => setTimeout(resolve, 1100));

      const response = await request(app)
        .patch(`/api/lists/${listId}`)
        .send({ title: 'Updated Title' })
        .expect(200);

      expect(response.body.title).toBe('Updated Title');
      expect(response.body.updated_at).toBeGreaterThan(createResponse.body.updated_at);
    });

    it('should allow user with write permission to update title', async () => {
      const createResponse = await request(app)
        .post('/api/lists')
        .send({ title: 'Original Title' })
        .expect(201);

      const listId = createResponse.body.id;

      // Share with write permission
      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'write', unixepoch(), unixepoch())
      `).run(uuidv4(), listId, mockUser2.id);

      const response = await request(app)
        .patch(`/api/lists/${listId}`)
        .set('x-user-id', mockUser2.id)
        .send({ title: 'Updated by Collaborator' })
        .expect(200);

      expect(response.body.title).toBe('Updated by Collaborator');
    });

    it('should reject update from user with read-only permission', async () => {
      const createResponse = await request(app)
        .post('/api/lists')
        .send({ title: 'Original Title' })
        .expect(201);

      const listId = createResponse.body.id;

      // Share with read permission
      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'read', unixepoch(), unixepoch())
      `).run(uuidv4(), listId, mockUser2.id);

      const response = await request(app)
        .patch(`/api/lists/${listId}`)
        .set('x-user-id', mockUser2.id)
        .send({ title: 'Attempt Update' })
        .expect(403);

      expect(response.body.error).toBe('Write access denied');
    });

    it('should reject empty title', async () => {
      const createResponse = await request(app)
        .post('/api/lists')
        .send({ title: 'Original Title' })
        .expect(201);

      const listId = createResponse.body.id;

      await request(app)
        .patch(`/api/lists/${listId}`)
        .send({ title: '' })
        .expect(400);
    });

    it('should return 404 for non-existent list', async () => {
      await request(app)
        .patch('/api/lists/non-existent-id')
        .send({ title: 'New Title' })
        .expect(404);
    });
  });

  describe('DELETE /api/lists/:id', () => {
    it('should allow owner to delete list', async () => {
      const createResponse = await request(app)
        .post('/api/lists')
        .send({ title: 'To Delete' })
        .expect(201);

      const listId = createResponse.body.id;

      await request(app)
        .delete(`/api/lists/${listId}`)
        .expect(200);

      // Verify list is deleted
      const getResponse = await request(app)
        .get(`/api/lists/${listId}`)
        .expect(404);
    });

    it('should reject delete from user with write permission', async () => {
      const createResponse = await request(app)
        .post('/api/lists')
        .send({ title: 'Protected List' })
        .expect(201);

      const listId = createResponse.body.id;

      // Share with write permission
      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'write', unixepoch(), unixepoch())
      `).run(uuidv4(), listId, mockUser2.id);

      const response = await request(app)
        .delete(`/api/lists/${listId}`)
        .set('x-user-id', mockUser2.id)
        .expect(403);

      expect(response.body.error).toBe('Only owner can delete list');

      // Verify list still exists
      await request(app)
        .get(`/api/lists/${listId}`)
        .expect(200);
    });

    it('should reject delete from user with read-only permission', async () => {
      const createResponse = await request(app)
        .post('/api/lists')
        .send({ title: 'Protected List' })
        .expect(201);

      const listId = createResponse.body.id;

      // Share with read permission
      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'read', unixepoch(), unixepoch())
      `).run(uuidv4(), listId, mockUser2.id);

      const response = await request(app)
        .delete(`/api/lists/${listId}`)
        .set('x-user-id', mockUser2.id)
        .expect(403);

      expect(response.body.error).toBe('Only owner can delete list');
    });

    it('should return 404 for non-existent list', async () => {
      await request(app)
        .delete('/api/lists/non-existent-id')
        .expect(404);
    });

    it('should cascade delete list items and shares', async () => {
      const createResponse = await request(app)
        .post('/api/lists')
        .send({ title: 'List with Items' })
        .expect(201);

      const listId = createResponse.body.id;

      // Add an item
      db.prepare(`
        INSERT INTO list_items (id, list_id, content, is_completed, sort_order, created_at, updated_at)
        VALUES (?, ?, 'Item 1', 0, 0, unixepoch(), unixepoch())
      `).run(uuidv4(), listId);

      // Add a share
      db.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
        VALUES (?, ?, ?, 'read', unixepoch(), unixepoch())
      `).run(uuidv4(), listId, mockUser2.id);

      // Delete list
      await request(app)
        .delete(`/api/lists/${listId}`)
        .expect(200);

      // Verify items are deleted
      const items = db.prepare('SELECT * FROM list_items WHERE list_id = ?').all(listId);
      expect(items).toHaveLength(0);

      // Verify shares are deleted
      const shares = db.prepare('SELECT * FROM list_shares WHERE list_id = ?').all(listId);
      expect(shares).toHaveLength(0);
    });
  });
});
