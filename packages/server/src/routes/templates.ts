import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import * as templatesService from '../services/templates.js';

const router = Router();

// Validation schemas
const createTemplateSchema = z.object({
  title: z.string().min(1).max(255),
});

const updateTemplateSchema = z.object({
  title: z.string().min(1).max(255),
});

const createTemplateItemSchema = z.object({
  content: z.string().min(1).max(1000),
});

const updateTemplateItemSchema = z.object({
  content: z.string().min(1).max(1000).optional(),
  sortOrder: z.number().int().min(0).optional(),
});

const applyTemplateSchema = z.object({
  target: z.enum(['new_list', 'existing_list']),
  listId: z.string().uuid().optional(),
  title: z.string().min(1).max(255).optional(),
});

// GET /api/templates - Get all templates for current user
router.get('/', requireAuth, async (req, res) => {
  try {
    const templates = await templatesService.getTemplatesForUser(req.user!.id);
    res.json({ templates });
  } catch (error) {
    console.error('Error fetching templates:', error);
    res.status(500).json({ error: 'Failed to fetch templates' });
  }
});

// POST /api/templates - Create a new template
router.post('/', requireAuth, async (req, res) => {
  try {
    const validation = createTemplateSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validation.error.errors 
      });
    }
    
    const template = await templatesService.createTemplate({
      ownerUserId: req.user!.id,
      title: validation.data.title,
    });
    
    res.status(201).json({ template });
  } catch (error) {
    console.error('Error creating template:', error);
    res.status(500).json({ error: 'Failed to create template' });
  }
});

// PATCH /api/templates/:id - Update template title
router.patch('/:id', requireAuth, async (req, res) => {
  try {
    const validation = updateTemplateSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validation.error.errors 
      });
    }
    
    // Check ownership
    const template = await templatesService.getTemplateById(req.params.id);
    if (!template) {
      return res.status(404).json({ error: 'Template not found' });
    }
    if (template.ownerUserId !== req.user!.id) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    const updated = await templatesService.updateTemplate(req.params.id, {
      title: validation.data.title,
    });
    
    res.json({ template: updated });
  } catch (error) {
    console.error('Error updating template:', error);
    res.status(500).json({ error: 'Failed to update template' });
  }
});

// DELETE /api/templates/:id - Delete template (owner only)
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    // Check ownership
    const template = await templatesService.getTemplateById(req.params.id);
    if (!template) {
      return res.status(404).json({ error: 'Template not found' });
    }
    if (template.ownerUserId !== req.user!.id) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    await templatesService.deleteTemplate(req.params.id);
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting template:', error);
    res.status(500).json({ error: 'Failed to delete template' });
  }
});

// GET /api/templates/:id/items - Get template items
router.get('/:id/items', requireAuth, async (req, res) => {
  try {
    // Check ownership
    const template = await templatesService.getTemplateById(req.params.id);
    if (!template) {
      return res.status(404).json({ error: 'Template not found' });
    }
    if (template.ownerUserId !== req.user!.id) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    const items = await templatesService.getTemplateItems(req.params.id);
    res.json({ items });
  } catch (error) {
    console.error('Error fetching template items:', error);
    res.status(500).json({ error: 'Failed to fetch template items' });
  }
});

// POST /api/templates/:id/items - Add item to template
router.post('/:id/items', requireAuth, async (req, res) => {
  try {
    const validation = createTemplateItemSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validation.error.errors 
      });
    }
    
    // Check ownership
    const template = await templatesService.getTemplateById(req.params.id);
    if (!template) {
      return res.status(404).json({ error: 'Template not found' });
    }
    if (template.ownerUserId !== req.user!.id) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    const item = await templatesService.createTemplateItem({
      templateId: req.params.id,
      content: validation.data.content,
    });
    
    res.status(201).json({ item });
  } catch (error) {
    console.error('Error creating template item:', error);
    res.status(500).json({ error: 'Failed to create template item' });
  }
});

// PATCH /api/template-items/:id - Update template item
router.patch('/template-items/:id', requireAuth, async (req, res) => {
  try {
    const validation = updateTemplateItemSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validation.error.errors 
      });
    }
    
    // Check ownership via template
    const item = await templatesService.getTemplateItemById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Template item not found' });
    }
    
    const template = await templatesService.getTemplateById(item.templateId);
    if (!template || template.ownerUserId !== req.user!.id) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    const updated = await templatesService.updateTemplateItem(req.params.id, validation.data);
    res.json({ item: updated });
  } catch (error) {
    console.error('Error updating template item:', error);
    res.status(500).json({ error: 'Failed to update template item' });
  }
});

// DELETE /api/template-items/:id - Delete template item
router.delete('/template-items/:id', requireAuth, async (req, res) => {
  try {
    // Check ownership via template
    const item = await templatesService.getTemplateItemById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Template item not found' });
    }
    
    const template = await templatesService.getTemplateById(item.templateId);
    if (!template || template.ownerUserId !== req.user!.id) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    await templatesService.deleteTemplateItem(req.params.id);
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting template item:', error);
    res.status(500).json({ error: 'Failed to delete template item' });
  }
});

// POST /api/templates/:id/apply - Apply template to new or existing list
router.post('/:id/apply', requireAuth, async (req, res) => {
  try {
    const validation = applyTemplateSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validation.error.errors 
      });
    }
    
    // Check ownership
    const template = await templatesService.getTemplateById(req.params.id);
    if (!template) {
      return res.status(404).json({ error: 'Template not found' });
    }
    if (template.ownerUserId !== req.user!.id) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    const result = await templatesService.applyTemplate({
      templateId: req.params.id,
      userId: req.user!.id,
      target: validation.data.target,
      listId: validation.data.listId,
      title: validation.data.title,
    });
    
    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }
    
    res.status(200).json({ list: result.list });
  } catch (error) {
    console.error('Error applying template:', error);
    res.status(500).json({ error: 'Failed to apply template' });
  }
});

export default router;
