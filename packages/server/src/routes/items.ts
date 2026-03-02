import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { requireListAccess } from '../middleware/permissions.js';
import * as itemsService from '../services/items.js';

const router = Router();

// Validation schemas
const createItemSchema = z.object({
  content: z.string().min(1).max(1000),
});

const updateItemSchema = z.object({
  content: z.string().min(1).max(1000).optional(),
  isCompleted: z.boolean().optional(),
  sortOrder: z.number().int().min(0).optional(),
});

// GET /api/lists/:id/items - Get all items for a list
router.get('/lists/:id/items', requireAuth, requireListAccess('read'), async (req, res) => {
  try {
    const items = await itemsService.getItemsForList(req.params.id);
    res.json({ items });
  } catch (error) {
    console.error('Error fetching items:', error);
    res.status(500).json({ error: 'Failed to fetch items' });
  }
});

// POST /api/lists/:id/items - Create a new item in a list
router.post('/lists/:id/items', requireAuth, requireListAccess('write'), async (req, res) => {
  try {
    const validation = createItemSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validation.error.errors 
      });
    }
    
    const item = await itemsService.createItem({
      listId: req.params.id,
      content: validation.data.content,
    });
    
    res.status(201).json({ item });
  } catch (error) {
    console.error('Error creating item:', error);
    res.status(500).json({ error: 'Failed to create item' });
  }
});

// PATCH /api/items/:id - Update an item
router.patch('/items/:id', requireAuth, requireListAccess('write'), async (req, res) => {
  try {
    const validation = updateItemSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validation.error.errors 
      });
    }
    
    const item = await itemsService.updateItem(req.params.id, validation.data);
    
    res.json({ item });
  } catch (error) {
    console.error('Error updating item:', error);
    res.status(500).json({ error: 'Failed to update item' });
  }
});

// POST /api/items/:id/toggle - Toggle item completion
router.post('/items/:id/toggle', requireAuth, requireListAccess('write'), async (req, res) => {
  try {
    const item = await itemsService.toggleItem(req.params.id);
    res.json({ item });
  } catch (error) {
    console.error('Error toggling item:', error);
    res.status(500).json({ error: 'Failed to toggle item' });
  }
});

// DELETE /api/items/:id - Delete an item
router.delete('/items/:id', requireAuth, requireListAccess('write'), async (req, res) => {
  try {
    await itemsService.deleteItem(req.params.id);
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting item:', error);
    res.status(500).json({ error: 'Failed to delete item' });
  }
});

export default router;
