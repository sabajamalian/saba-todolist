import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { requireListAccess } from '../middleware/permissions.js';
import * as sharingService from '../services/sharing.js';

const router = Router();

// Validation schemas
const shareListSchema = z.object({
  email: z.string().email(),
  permission: z.enum(['read', 'write']),
});

// POST /api/lists/:id/share - Share list with another user
router.post('/:id/share', requireAuth, requireListAccess('owner'), async (req, res) => {
  try {
    const validation = shareListSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validation.error.errors 
      });
    }
    
    const result = await sharingService.shareList({
      listId: req.params.id,
      email: validation.data.email,
      permission: validation.data.permission,
    });
    
    if (!result.success) {
      return res.status(404).json({ error: result.error });
    }
    
    res.status(200).json({ 
      share: result.share,
      user: {
        id: result.user!.id,
        email: result.user!.email,
        name: result.user!.name,
        avatarUrl: result.user!.avatarUrl,
      }
    });
  } catch (error) {
    console.error('Error sharing list:', error);
    res.status(500).json({ error: 'Failed to share list' });
  }
});

// DELETE /api/lists/:id/share/:userId - Remove share
router.delete('/:id/share/:userId', requireAuth, requireListAccess('owner'), async (req, res) => {
  try {
    await sharingService.removeShare(req.params.id, req.params.userId);
    res.status(204).send();
  } catch (error) {
    console.error('Error removing share:', error);
    res.status(500).json({ error: 'Failed to remove share' });
  }
});

// GET /api/lists/:id/shares - Get all shares for a list
router.get('/:id/shares', requireAuth, requireListAccess('owner'), async (req, res) => {
  try {
    const shares = await sharingService.getListShares(req.params.id);
    res.json({ shares });
  } catch (error) {
    console.error('Error fetching shares:', error);
    res.status(500).json({ error: 'Failed to fetch shares' });
  }
});

export default router;
