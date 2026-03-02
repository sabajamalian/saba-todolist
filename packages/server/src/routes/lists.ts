import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { requireListAccess } from '../middleware/permissions.js';
import * as listsService from '../services/lists.js';

const router = Router();

// Validation schemas
const createListSchema = z.object({
  title: z.string().min(1).max(255),
});

const updateListSchema = z.object({
  title: z.string().min(1).max(255),
});

// GET /api/lists - Get all lists for current user
router.get('/', requireAuth, async (req, res) => {
  try {
    const lists = await listsService.getListsForUser(req.user!.id);
    res.json({ lists });
  } catch (error) {
    console.error('Error fetching lists:', error);
    res.status(500).json({ error: 'Failed to fetch lists' });
  }
});

// POST /api/lists - Create a new list
router.post('/', requireAuth, async (req, res) => {
  try {
    const validation = createListSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validation.error.errors 
      });
    }
    
    const list = await listsService.createList({
      ownerUserId: req.user!.id,
      title: validation.data.title,
    });
    
    res.status(201).json({ list });
  } catch (error) {
    console.error('Error creating list:', error);
    res.status(500).json({ error: 'Failed to create list' });
  }
});

// PATCH /api/lists/:id - Update list title
router.patch('/:id', requireAuth, requireListAccess('write'), async (req, res) => {
  try {
    const validation = updateListSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validation.error.errors 
      });
    }
    
    const list = await listsService.updateList(req.params.id, {
      title: validation.data.title,
    });
    
    res.json({ list });
  } catch (error) {
    console.error('Error updating list:', error);
    res.status(500).json({ error: 'Failed to update list' });
  }
});

// DELETE /api/lists/:id - Delete list (owner only)
router.delete('/:id', requireAuth, requireListAccess('owner'), async (req, res) => {
  try {
    await listsService.deleteList(req.params.id);
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting list:', error);
    res.status(500).json({ error: 'Failed to delete list' });
  }
});

export default router;
