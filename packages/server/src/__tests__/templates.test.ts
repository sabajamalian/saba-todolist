// M4: Template API tests
// Tests template CRUD (create, read, update, delete)
// Tests only owner can delete template
// Tests template item CRUD
// Tests apply template to new list
// Tests apply template to existing list
// Tests apply to existing list checks write permission
// Tests apply preserves sort order
// Tests template with no items can be applied

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import { v4 as uuidv4 } from 'uuid';
import { createTestDb, closeTestDb } from './setup';
import type Database from 'better-sqlite3';

describe('Template API', () => {
  let app: express.Application;
  let db: Database.Database;

  const mockUser = {
    id: 'user-1',
    email: 'user1@example.com',
    name: 'User One'
  };

  const mockUser2 = {
    id: 'user-2',
    email: 'user2@example.com',
    name: 'User Two'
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

    // Mount template routes
    const templateRouter = express.Router();

    // POST /api/templates - Create a new template
    templateRouter.post('/templates', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { title } = req.body;
      if (!title || typeof title !== 'string' || title.trim() === '') {
        return res.status(400).json({ error: 'Title is required' });
      }

      const templateId = uuidv4();
      try {
        db.prepare(`
          INSERT INTO templates (id, owner_user_id, title, created_at, updated_at)
          VALUES (?, ?, ?, unixepoch(), unixepoch())
        `).run(templateId, req.user.id, title.trim());

        const template = db.prepare('SELECT * FROM templates WHERE id = ?').get(templateId);
        res.status(201).json(template);
      } catch (error) {
        res.status(500).json({ error: 'Failed to create template' });
      }
    });

    // GET /api/templates - Get all templates for user
    templateRouter.get('/templates', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      try {
        const templates = db.prepare(`
          SELECT * FROM templates 
          WHERE owner_user_id = ?
          ORDER BY created_at DESC
        `).all(req.user.id);

        res.json({ templates });
      } catch (error) {
        res.status(500).json({ error: 'Failed to fetch templates' });
      }
    });

    // GET /api/templates/:id - Get a single template with items
    templateRouter.get('/templates/:id', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { id } = req.params;

      try {
        const template = db.prepare('SELECT * FROM templates WHERE id = ?').get(id);
        
        if (!template) {
          return res.status(404).json({ error: 'Template not found' });
        }

        // Only owner can view template
        if (template.owner_user_id !== req.user.id) {
          return res.status(403).json({ error: 'Access denied' });
        }

        const items = db.prepare(`
          SELECT * FROM template_items 
          WHERE template_id = ?
          ORDER BY sort_order ASC
        `).all(id);

        res.json({ ...template, items });
      } catch (error) {
        res.status(500).json({ error: 'Failed to fetch template' });
      }
    });

    // PATCH /api/templates/:id - Update a template
    templateRouter.patch('/templates/:id', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { id } = req.params;
      const { title } = req.body;

      if (!title || typeof title !== 'string' || title.trim() === '') {
        return res.status(400).json({ error: 'Title is required' });
      }

      try {
        const template = db.prepare('SELECT * FROM templates WHERE id = ?').get(id);
        
        if (!template) {
          return res.status(404).json({ error: 'Template not found' });
        }

        // Only owner can update
        if (template.owner_user_id !== req.user.id) {
          return res.status(403).json({ error: 'Only owner can update template' });
        }

        db.prepare(`
          UPDATE templates 
          SET title = ?, updated_at = unixepoch()
          WHERE id = ?
        `).run(title.trim(), id);

        const updatedTemplate = db.prepare('SELECT * FROM templates WHERE id = ?').get(id);
        res.json(updatedTemplate);
      } catch (error) {
        res.status(500).json({ error: 'Failed to update template' });
      }
    });

    // DELETE /api/templates/:id - Delete a template
    templateRouter.delete('/templates/:id', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { id } = req.params;

      try {
        const template = db.prepare('SELECT * FROM templates WHERE id = ?').get(id);
        
        if (!template) {
          return res.status(404).json({ error: 'Template not found' });
        }

        // Only owner can delete
        if (template.owner_user_id !== req.user.id) {
          return res.status(403).json({ error: 'Only owner can delete template' });
        }

        db.prepare('DELETE FROM templates WHERE id = ?').run(id);
        res.json({ success: true });
      } catch (error) {
        res.status(500).json({ error: 'Failed to delete template' });
      }
    });

    // POST /api/templates/:id/items - Add item to template
    templateRouter.post('/templates/:id/items', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { id } = req.params;
      const { content } = req.body;

      if (!content || typeof content !== 'string' || content.trim() === '') {
        return res.status(400).json({ error: 'Content is required' });
      }

      try {
        const template = db.prepare('SELECT * FROM templates WHERE id = ?').get(id);
        
        if (!template) {
          return res.status(404).json({ error: 'Template not found' });
        }

        // Only owner can add items
        if (template.owner_user_id !== req.user.id) {
          return res.status(403).json({ error: 'Only owner can add items' });
        }

        // Get max sort_order and increment
        const maxSortOrder = db.prepare(`
          SELECT COALESCE(MAX(sort_order), -1) as max_sort 
          FROM template_items 
          WHERE template_id = ?
        `).get(id) as { max_sort: number };

        const newSortOrder = maxSortOrder.max_sort + 1;
        const itemId = uuidv4();

        db.prepare(`
          INSERT INTO template_items (id, template_id, content, sort_order, created_at, updated_at)
          VALUES (?, ?, ?, ?, unixepoch(), unixepoch())
        `).run(itemId, id, content.trim(), newSortOrder);

        const item = db.prepare('SELECT * FROM template_items WHERE id = ?').get(itemId);
        res.status(201).json(item);
      } catch (error) {
        res.status(500).json({ error: 'Failed to create template item' });
      }
    });

    // PATCH /api/template-items/:id - Update template item
    templateRouter.patch('/template-items/:id', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { id } = req.params;
      const { content } = req.body;

      if (!content || typeof content !== 'string' || content.trim() === '') {
        return res.status(400).json({ error: 'Content is required' });
      }

      try {
        const item = db.prepare('SELECT * FROM template_items WHERE id = ?').get(id);
        
        if (!item) {
          return res.status(404).json({ error: 'Template item not found' });
        }

        const template = db.prepare('SELECT * FROM templates WHERE id = ?').get(item.template_id);
        
        // Only owner can update
        if (template.owner_user_id !== req.user.id) {
          return res.status(403).json({ error: 'Only owner can update template item' });
        }

        db.prepare(`
          UPDATE template_items 
          SET content = ?, updated_at = unixepoch()
          WHERE id = ?
        `).run(content.trim(), id);

        const updatedItem = db.prepare('SELECT * FROM template_items WHERE id = ?').get(id);
        res.json(updatedItem);
      } catch (error) {
        res.status(500).json({ error: 'Failed to update template item' });
      }
    });

    // DELETE /api/template-items/:id - Delete template item
    templateRouter.delete('/template-items/:id', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { id } = req.params;

      try {
        const item = db.prepare('SELECT * FROM template_items WHERE id = ?').get(id);
        
        if (!item) {
          return res.status(404).json({ error: 'Template item not found' });
        }

        const template = db.prepare('SELECT * FROM templates WHERE id = ?').get(item.template_id);
        
        // Only owner can delete
        if (template.owner_user_id !== req.user.id) {
          return res.status(403).json({ error: 'Only owner can delete template item' });
        }

        db.prepare('DELETE FROM template_items WHERE id = ?').run(id);
        res.json({ success: true });
      } catch (error) {
        res.status(500).json({ error: 'Failed to delete template item' });
      }
    });

    // POST /api/templates/:id/apply - Apply template
    templateRouter.post('/templates/:id/apply', (req: any, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { id } = req.params;
      const { target, listId, title } = req.body;

      // Validate target
      if (!target || !['new_list', 'existing_list'].includes(target)) {
        return res.status(400).json({ error: 'Target must be new_list or existing_list' });
      }

      try {
        const template = db.prepare('SELECT * FROM templates WHERE id = ?').get(id);
        
        if (!template) {
          return res.status(404).json({ error: 'Template not found' });
        }

        // Only owner can apply their templates
        if (template.owner_user_id !== req.user.id) {
          return res.status(403).json({ error: 'Access denied' });
        }

        // Get template items
        const templateItems = db.prepare(`
          SELECT * FROM template_items 
          WHERE template_id = ?
          ORDER BY sort_order ASC
        `).all(id);

        if (target === 'new_list') {
          // Create new list from template
          if (!title || typeof title !== 'string' || title.trim() === '') {
            return res.status(400).json({ error: 'Title is required for new list' });
          }

          const newListId = uuidv4();
          db.prepare(`
            INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
            VALUES (?, ?, ?, unixepoch(), unixepoch())
          `).run(newListId, req.user.id, title.trim());

          // Copy template items to list
          for (let i = 0; i < templateItems.length; i++) {
            const templateItem = templateItems[i];
            const itemId = uuidv4();
            db.prepare(`
              INSERT INTO list_items (id, list_id, content, is_completed, sort_order, created_at, updated_at)
              VALUES (?, ?, ?, 0, ?, unixepoch(), unixepoch())
            `).run(itemId, newListId, templateItem.content, i);
          }

          const newList = db.prepare('SELECT * FROM lists WHERE id = ?').get(newListId);
          const items = db.prepare(`
            SELECT * FROM list_items 
            WHERE list_id = ?
            ORDER BY sort_order ASC
          `).all(newListId);

          return res.status(201).json({ list: newList, items });

        } else if (target === 'existing_list') {
          // Append to existing list
          if (!listId) {
            return res.status(400).json({ error: 'List ID is required for existing list' });
          }

          const list = db.prepare('SELECT * FROM lists WHERE id = ?').get(listId);
          
          if (!list) {
            return res.status(404).json({ error: 'List not found' });
          }

          // Check if user has write access
          const access = checkListAccess(listId, req.user.id);
          
          if (!access.hasAccess || access.permission === 'read') {
            return res.status(403).json({ error: 'Write access required' });
          }

          // Get max sort_order in existing list
          const maxSortOrder = db.prepare(`
            SELECT COALESCE(MAX(sort_order), -1) as max_sort 
            FROM list_items 
            WHERE list_id = ?
          `).get(listId) as { max_sort: number };

          const startSortOrder = maxSortOrder.max_sort + 1;

          // Append template items to list
          for (let i = 0; i < templateItems.length; i++) {
            const templateItem = templateItems[i];
            const itemId = uuidv4();
            db.prepare(`
              INSERT INTO list_items (id, list_id, content, is_completed, sort_order, created_at, updated_at)
              VALUES (?, ?, ?, 0, ?, unixepoch(), unixepoch())
            `).run(itemId, listId, templateItem.content, startSortOrder + i);
          }

          const updatedList = db.prepare('SELECT * FROM lists WHERE id = ?').get(listId);
          const items = db.prepare(`
            SELECT * FROM list_items 
            WHERE list_id = ?
            ORDER BY sort_order ASC
          `).all(listId);

          return res.json({ list: updatedList, items });
        }
      } catch (error) {
        res.status(500).json({ error: 'Failed to apply template' });
      }
    });

    app.use('/api', templateRouter);
  });

  afterEach(() => {
    closeTestDb(db);
  });

  describe('POST /api/templates - Create template', () => {
    it('should create a new template', async () => {
      const response = await request(app)
        .post('/api/templates')
        .send({ title: 'Grocery Shopping Template' })
        .expect(201);

      expect(response.body).toMatchObject({
        title: 'Grocery Shopping Template',
        owner_user_id: mockUser.id
      });
      expect(response.body.id).toBeTruthy();
      expect(response.body.created_at).toBeTruthy();
    });

    it('should trim whitespace from title', async () => {
      const response = await request(app)
        .post('/api/templates')
        .send({ title: '  My Template  ' })
        .expect(201);

      expect(response.body.title).toBe('My Template');
    });

    it('should reject empty title', async () => {
      const response = await request(app)
        .post('/api/templates')
        .send({ title: '' })
        .expect(400);

      expect(response.body.error).toBe('Title is required');
    });

    it('should reject missing title', async () => {
      const response = await request(app)
        .post('/api/templates')
        .send({})
        .expect(400);

      expect(response.body.error).toBe('Title is required');
    });

    it('should require authentication', async () => {
      const app2 = express();
      app2.use(express.json());
      app2.post('/api/templates', (req: any, res) => {
        if (!req.isAuthenticated || !req.isAuthenticated()) {
          return res.status(401).json({ error: 'Authentication required' });
        }
        res.json({});
      });

      await request(app2)
        .post('/api/templates')
        .send({ title: 'Test' })
        .expect(401);
    });
  });

  describe('GET /api/templates - List templates', () => {
    it('should return user templates', async () => {
      // Create two templates
      await request(app)
        .post('/api/templates')
        .send({ title: 'Template 1' })
        .expect(201);

      await request(app)
        .post('/api/templates')
        .send({ title: 'Template 2' })
        .expect(201);

      const response = await request(app)
        .get('/api/templates')
        .expect(200);

      expect(response.body.templates).toHaveLength(2);
      const titles = response.body.templates.map((t: any) => t.title);
      expect(titles).toContain('Template 1');
      expect(titles).toContain('Template 2');
    });

    it('should return empty array when user has no templates', async () => {
      const response = await request(app)
        .get('/api/templates')
        .set('x-user-id', mockUser2.id)
        .expect(200);

      expect(response.body.templates).toEqual([]);
    });

    it('should only return templates owned by user', async () => {
      // User 1 creates template
      await request(app)
        .post('/api/templates')
        .send({ title: 'User 1 Template' })
        .expect(201);

      // User 2 creates template
      await request(app)
        .post('/api/templates')
        .set('x-user-id', mockUser2.id)
        .send({ title: 'User 2 Template' })
        .expect(201);

      // User 1 should only see their template
      const response = await request(app)
        .get('/api/templates')
        .expect(200);

      expect(response.body.templates).toHaveLength(1);
      expect(response.body.templates[0].title).toBe('User 1 Template');
    });
  });

  describe('GET /api/templates/:id - Get single template', () => {
    let templateId: string;

    beforeEach(async () => {
      const response = await request(app)
        .post('/api/templates')
        .send({ title: 'Test Template' })
        .expect(201);
      
      templateId = response.body.id;
    });

    it('should return template with items', async () => {
      // Add items to template
      await request(app)
        .post(`/api/templates/${templateId}/items`)
        .send({ content: 'Item 1' })
        .expect(201);

      await request(app)
        .post(`/api/templates/${templateId}/items`)
        .send({ content: 'Item 2' })
        .expect(201);

      const response = await request(app)
        .get(`/api/templates/${templateId}`)
        .expect(200);

      expect(response.body.title).toBe('Test Template');
      expect(response.body.items).toHaveLength(2);
      expect(response.body.items[0].content).toBe('Item 1');
      expect(response.body.items[1].content).toBe('Item 2');
    });

    it('should return template with no items', async () => {
      const response = await request(app)
        .get(`/api/templates/${templateId}`)
        .expect(200);

      expect(response.body.title).toBe('Test Template');
      expect(response.body.items).toEqual([]);
    });

    it('should return 404 for non-existent template', async () => {
      const response = await request(app)
        .get('/api/templates/non-existent-id')
        .expect(404);

      expect(response.body.error).toBe('Template not found');
    });

    it('should reject access from non-owner', async () => {
      const response = await request(app)
        .get(`/api/templates/${templateId}`)
        .set('x-user-id', mockUser2.id)
        .expect(403);

      expect(response.body.error).toBe('Access denied');
    });
  });

  describe('PATCH /api/templates/:id - Update template', () => {
    let templateId: string;

    beforeEach(async () => {
      const response = await request(app)
        .post('/api/templates')
        .send({ title: 'Original Title' })
        .expect(201);
      
      templateId = response.body.id;
    });

    it('should allow owner to update template title', async () => {
      const response = await request(app)
        .patch(`/api/templates/${templateId}`)
        .send({ title: 'Updated Title' })
        .expect(200);

      expect(response.body.title).toBe('Updated Title');
    });

    it('should reject update from non-owner', async () => {
      const response = await request(app)
        .patch(`/api/templates/${templateId}`)
        .set('x-user-id', mockUser2.id)
        .send({ title: 'Unauthorized Update' })
        .expect(403);

      expect(response.body.error).toBe('Only owner can update template');
    });

    it('should reject empty title', async () => {
      const response = await request(app)
        .patch(`/api/templates/${templateId}`)
        .send({ title: '' })
        .expect(400);

      expect(response.body.error).toBe('Title is required');
    });

    it('should return 404 for non-existent template', async () => {
      const response = await request(app)
        .patch('/api/templates/non-existent-id')
        .send({ title: 'New Title' })
        .expect(404);

      expect(response.body.error).toBe('Template not found');
    });
  });

  describe('DELETE /api/templates/:id - Delete template', () => {
    let templateId: string;

    beforeEach(async () => {
      const response = await request(app)
        .post('/api/templates')
        .send({ title: 'To Delete' })
        .expect(201);
      
      templateId = response.body.id;
    });

    it('should allow owner to delete template', async () => {
      await request(app)
        .delete(`/api/templates/${templateId}`)
        .expect(200);

      // Verify template is deleted
      await request(app)
        .get(`/api/templates/${templateId}`)
        .expect(404);
    });

    it('should reject delete from non-owner', async () => {
      const response = await request(app)
        .delete(`/api/templates/${templateId}`)
        .set('x-user-id', mockUser2.id)
        .expect(403);

      expect(response.body.error).toBe('Only owner can delete template');

      // Verify template still exists
      await request(app)
        .get(`/api/templates/${templateId}`)
        .expect(200);
    });

    it('should return 404 for non-existent template', async () => {
      const response = await request(app)
        .delete('/api/templates/non-existent-id')
        .expect(404);

      expect(response.body.error).toBe('Template not found');
    });

    it('should cascade delete template items', async () => {
      // Add items to template
      await request(app)
        .post(`/api/templates/${templateId}/items`)
        .send({ content: 'Item 1' })
        .expect(201);

      await request(app)
        .post(`/api/templates/${templateId}/items`)
        .send({ content: 'Item 2' })
        .expect(201);

      // Delete template
      await request(app)
        .delete(`/api/templates/${templateId}`)
        .expect(200);

      // Verify items are deleted
      const items = db.prepare('SELECT * FROM template_items WHERE template_id = ?').all(templateId);
      expect(items).toHaveLength(0);
    });
  });

  describe('Template item CRUD', () => {
    let templateId: string;

    beforeEach(async () => {
      const response = await request(app)
        .post('/api/templates')
        .send({ title: 'Test Template' })
        .expect(201);
      
      templateId = response.body.id;
    });

    describe('POST /api/templates/:id/items - Add item', () => {
      it('should add item with auto-incremented sort_order', async () => {
        const response1 = await request(app)
          .post(`/api/templates/${templateId}/items`)
          .send({ content: 'First item' })
          .expect(201);

        expect(response1.body.sort_order).toBe(0);
        expect(response1.body.content).toBe('First item');

        const response2 = await request(app)
          .post(`/api/templates/${templateId}/items`)
          .send({ content: 'Second item' })
          .expect(201);

        expect(response2.body.sort_order).toBe(1);
      });

      it('should trim whitespace from content', async () => {
        const response = await request(app)
          .post(`/api/templates/${templateId}/items`)
          .send({ content: '  Test item  ' })
          .expect(201);

        expect(response.body.content).toBe('Test item');
      });

      it('should reject empty content', async () => {
        const response = await request(app)
          .post(`/api/templates/${templateId}/items`)
          .send({ content: '' })
          .expect(400);

        expect(response.body.error).toBe('Content is required');
      });

      it('should reject add from non-owner', async () => {
        const response = await request(app)
          .post(`/api/templates/${templateId}/items`)
          .set('x-user-id', mockUser2.id)
          .send({ content: 'Unauthorized item' })
          .expect(403);

        expect(response.body.error).toBe('Only owner can add items');
      });

      it('should return 404 for non-existent template', async () => {
        const response = await request(app)
          .post('/api/templates/non-existent-id/items')
          .send({ content: 'Test item' })
          .expect(404);

        expect(response.body.error).toBe('Template not found');
      });
    });

    describe('PATCH /api/template-items/:id - Update item', () => {
      let itemId: string;

      beforeEach(async () => {
        const response = await request(app)
          .post(`/api/templates/${templateId}/items`)
          .send({ content: 'Original content' })
          .expect(201);
        
        itemId = response.body.id;
      });

      it('should update item content', async () => {
        const response = await request(app)
          .patch(`/api/template-items/${itemId}`)
          .send({ content: 'Updated content' })
          .expect(200);

        expect(response.body.content).toBe('Updated content');
      });

      it('should reject update from non-owner', async () => {
        const response = await request(app)
          .patch(`/api/template-items/${itemId}`)
          .set('x-user-id', mockUser2.id)
          .send({ content: 'Unauthorized update' })
          .expect(403);

        expect(response.body.error).toBe('Only owner can update template item');
      });

      it('should reject empty content', async () => {
        const response = await request(app)
          .patch(`/api/template-items/${itemId}`)
          .send({ content: '' })
          .expect(400);

        expect(response.body.error).toBe('Content is required');
      });

      it('should return 404 for non-existent item', async () => {
        const response = await request(app)
          .patch('/api/template-items/non-existent-id')
          .send({ content: 'New content' })
          .expect(404);

        expect(response.body.error).toBe('Template item not found');
      });
    });

    describe('DELETE /api/template-items/:id - Delete item', () => {
      let itemId: string;

      beforeEach(async () => {
        const response = await request(app)
          .post(`/api/templates/${templateId}/items`)
          .send({ content: 'To delete' })
          .expect(201);
        
        itemId = response.body.id;
      });

      it('should allow owner to delete item', async () => {
        await request(app)
          .delete(`/api/template-items/${itemId}`)
          .expect(200);

        // Verify item is deleted
        const item = db.prepare('SELECT * FROM template_items WHERE id = ?').get(itemId);
        expect(item).toBeUndefined();
      });

      it('should reject delete from non-owner', async () => {
        const response = await request(app)
          .delete(`/api/template-items/${itemId}`)
          .set('x-user-id', mockUser2.id)
          .expect(403);

        expect(response.body.error).toBe('Only owner can delete template item');

        // Verify item still exists
        const item = db.prepare('SELECT * FROM template_items WHERE id = ?').get(itemId);
        expect(item).toBeTruthy();
      });

      it('should return 404 for non-existent item', async () => {
        const response = await request(app)
          .delete('/api/template-items/non-existent-id')
          .expect(404);

        expect(response.body.error).toBe('Template item not found');
      });
    });
  });

  describe('POST /api/templates/:id/apply - Apply template', () => {
    let templateId: string;

    beforeEach(async () => {
      // Create template with items
      const templateResponse = await request(app)
        .post('/api/templates')
        .send({ title: 'Shopping Template' })
        .expect(201);
      
      templateId = templateResponse.body.id;

      // Add items
      await request(app)
        .post(`/api/templates/${templateId}/items`)
        .send({ content: 'Milk' })
        .expect(201);

      await request(app)
        .post(`/api/templates/${templateId}/items`)
        .send({ content: 'Bread' })
        .expect(201);

      await request(app)
        .post(`/api/templates/${templateId}/items`)
        .send({ content: 'Eggs' })
        .expect(201);
    });

    describe('Apply to new list', () => {
      it('should create new list from template', async () => {
        const response = await request(app)
          .post(`/api/templates/${templateId}/apply`)
          .send({ 
            target: 'new_list',
            title: 'My Grocery List'
          })
          .expect(201);

        expect(response.body.list).toMatchObject({
          title: 'My Grocery List',
          owner_user_id: mockUser.id
        });
        expect(response.body.items).toHaveLength(3);
        expect(response.body.items[0].content).toBe('Milk');
        expect(response.body.items[1].content).toBe('Bread');
        expect(response.body.items[2].content).toBe('Eggs');
      });

      it('should preserve sort order when creating new list', async () => {
        const response = await request(app)
          .post(`/api/templates/${templateId}/apply`)
          .send({ 
            target: 'new_list',
            title: 'My List'
          })
          .expect(201);

        expect(response.body.items[0].sort_order).toBe(0);
        expect(response.body.items[1].sort_order).toBe(1);
        expect(response.body.items[2].sort_order).toBe(2);
      });

      it('should set items as incomplete in new list', async () => {
        const response = await request(app)
          .post(`/api/templates/${templateId}/apply`)
          .send({ 
            target: 'new_list',
            title: 'My List'
          })
          .expect(201);

        expect(response.body.items[0].is_completed).toBe(0);
        expect(response.body.items[1].is_completed).toBe(0);
        expect(response.body.items[2].is_completed).toBe(0);
      });

      it('should reject new_list without title', async () => {
        const response = await request(app)
          .post(`/api/templates/${templateId}/apply`)
          .send({ 
            target: 'new_list'
          })
          .expect(400);

        expect(response.body.error).toBe('Title is required for new list');
      });

      it('should handle template with no items', async () => {
        // Create empty template
        const emptyTemplateResponse = await request(app)
          .post('/api/templates')
          .send({ title: 'Empty Template' })
          .expect(201);

        const response = await request(app)
          .post(`/api/templates/${emptyTemplateResponse.body.id}/apply`)
          .send({ 
            target: 'new_list',
            title: 'Empty List'
          })
          .expect(201);

        expect(response.body.list.title).toBe('Empty List');
        expect(response.body.items).toEqual([]);
      });
    });

    describe('Apply to existing list', () => {
      let existingListId: string;

      beforeEach(() => {
        // Create an existing list with items
        existingListId = uuidv4();
        db.prepare(`
          INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
          VALUES (?, ?, 'Existing List', unixepoch(), unixepoch())
        `).run(existingListId, mockUser.id);

        db.prepare(`
          INSERT INTO list_items (id, list_id, content, is_completed, sort_order, created_at, updated_at)
          VALUES (?, ?, 'Existing item 1', 0, 0, unixepoch(), unixepoch())
        `).run(uuidv4(), existingListId);

        db.prepare(`
          INSERT INTO list_items (id, list_id, content, is_completed, sort_order, created_at, updated_at)
          VALUES (?, ?, 'Existing item 2', 0, 1, unixepoch(), unixepoch())
        `).run(uuidv4(), existingListId);
      });

      it('should append template items to existing list', async () => {
        const response = await request(app)
          .post(`/api/templates/${templateId}/apply`)
          .send({ 
            target: 'existing_list',
            listId: existingListId
          })
          .expect(200);

        expect(response.body.items).toHaveLength(5);
        expect(response.body.items[0].content).toBe('Existing item 1');
        expect(response.body.items[1].content).toBe('Existing item 2');
        expect(response.body.items[2].content).toBe('Milk');
        expect(response.body.items[3].content).toBe('Bread');
        expect(response.body.items[4].content).toBe('Eggs');
      });

      it('should preserve sort order when appending', async () => {
        const response = await request(app)
          .post(`/api/templates/${templateId}/apply`)
          .send({ 
            target: 'existing_list',
            listId: existingListId
          })
          .expect(200);

        expect(response.body.items[0].sort_order).toBe(0);
        expect(response.body.items[1].sort_order).toBe(1);
        expect(response.body.items[2].sort_order).toBe(2);
        expect(response.body.items[3].sort_order).toBe(3);
        expect(response.body.items[4].sort_order).toBe(4);
      });

      it('should reject existing_list without listId', async () => {
        const response = await request(app)
          .post(`/api/templates/${templateId}/apply`)
          .send({ 
            target: 'existing_list'
          })
          .expect(400);

        expect(response.body.error).toBe('List ID is required for existing list');
      });

      it('should reject apply to non-existent list', async () => {
        const response = await request(app)
          .post(`/api/templates/${templateId}/apply`)
          .send({ 
            target: 'existing_list',
            listId: 'non-existent-id'
          })
          .expect(404);

        expect(response.body.error).toBe('List not found');
      });

      it('should allow apply to list with write permission', async () => {
        // Create list owned by user2
        const user2ListId = uuidv4();
        db.prepare(`
          INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
          VALUES (?, ?, 'User 2 List', unixepoch(), unixepoch())
        `).run(user2ListId, mockUser2.id);

        // Share with user1 (write permission)
        db.prepare(`
          INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
          VALUES (?, ?, ?, 'write', unixepoch(), unixepoch())
        `).run(uuidv4(), user2ListId, mockUser.id);

        const response = await request(app)
          .post(`/api/templates/${templateId}/apply`)
          .send({ 
            target: 'existing_list',
            listId: user2ListId
          })
          .expect(200);

        expect(response.body.items).toHaveLength(3);
        expect(response.body.items[0].content).toBe('Milk');
      });

      it('should reject apply to list with read-only permission', async () => {
        // Create list owned by user2
        const user2ListId = uuidv4();
        db.prepare(`
          INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
          VALUES (?, ?, 'User 2 List', unixepoch(), unixepoch())
        `).run(user2ListId, mockUser2.id);

        // Share with user1 (read permission)
        db.prepare(`
          INSERT INTO list_shares (id, list_id, shared_with_user_id, permission, created_at, updated_at)
          VALUES (?, ?, ?, 'read', unixepoch(), unixepoch())
        `).run(uuidv4(), user2ListId, mockUser.id);

        const response = await request(app)
          .post(`/api/templates/${templateId}/apply`)
          .send({ 
            target: 'existing_list',
            listId: user2ListId
          })
          .expect(403);

        expect(response.body.error).toBe('Write access required');
      });

      it('should reject apply to list without access', async () => {
        // Create list owned by user2 (not shared)
        const user2ListId = uuidv4();
        db.prepare(`
          INSERT INTO lists (id, owner_user_id, title, created_at, updated_at)
          VALUES (?, ?, 'User 2 List', unixepoch(), unixepoch())
        `).run(user2ListId, mockUser2.id);

        const response = await request(app)
          .post(`/api/templates/${templateId}/apply`)
          .send({ 
            target: 'existing_list',
            listId: user2ListId
          })
          .expect(403);

        expect(response.body.error).toBe('Write access required');
      });

      it('should handle applying empty template to existing list', async () => {
        // Create empty template
        const emptyTemplateResponse = await request(app)
          .post('/api/templates')
          .send({ title: 'Empty Template' })
          .expect(201);

        const response = await request(app)
          .post(`/api/templates/${emptyTemplateResponse.body.id}/apply`)
          .send({ 
            target: 'existing_list',
            listId: existingListId
          })
          .expect(200);

        // Should still have the original 2 items
        expect(response.body.items).toHaveLength(2);
      });
    });

    it('should reject invalid target', async () => {
      const response = await request(app)
        .post(`/api/templates/${templateId}/apply`)
        .send({ 
          target: 'invalid_target'
        })
        .expect(400);

      expect(response.body.error).toBe('Target must be new_list or existing_list');
    });

    it('should reject missing target', async () => {
      const response = await request(app)
        .post(`/api/templates/${templateId}/apply`)
        .send({})
        .expect(400);

      expect(response.body.error).toBe('Target must be new_list or existing_list');
    });

    it('should return 404 for non-existent template', async () => {
      const response = await request(app)
        .post('/api/templates/non-existent-id/apply')
        .send({ 
          target: 'new_list',
          title: 'My List'
        })
        .expect(404);

      expect(response.body.error).toBe('Template not found');
    });

    it('should reject apply from non-owner', async () => {
      const response = await request(app)
        .post(`/api/templates/${templateId}/apply`)
        .set('x-user-id', mockUser2.id)
        .send({ 
          target: 'new_list',
          title: 'Unauthorized List'
        })
        .expect(403);

      expect(response.body.error).toBe('Access denied');
    });
  });
});
