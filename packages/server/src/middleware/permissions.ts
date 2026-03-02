import { Request, Response, NextFunction } from 'express';
import { getUserPermissionForList } from '../services/lists.js';
import { getItemById } from '../services/items.js';

export type RequiredPermission = 'read' | 'write' | 'owner';

export function requireListAccess(requiredPermission: RequiredPermission) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Unauthorized' });
      }
      
      const userId = req.user.id;
      let listId: string | undefined;
      
      // Get listId from params (for list routes) or from item (for item routes)
      if (req.params.id && req.path.includes('/lists/')) {
        listId = req.params.id;
      } else if (req.params.id && req.path.includes('/items/')) {
        // For item routes, we need to look up the item to get the listId
        const item = await getItemById(req.params.id);
        if (!item) {
          return res.status(404).json({ error: 'Item not found' });
        }
        listId = item.listId;
      }
      
      if (!listId) {
        return res.status(400).json({ error: 'List ID not found' });
      }
      
      // Get user's permission for this list
      const userPermission = await getUserPermissionForList(userId, listId);
      
      if (!userPermission) {
        return res.status(403).json({ error: 'Access denied' });
      }
      
      // Check if user has required permission
      const hasAccess = checkPermission(userPermission, requiredPermission);
      
      if (!hasAccess) {
        return res.status(403).json({ error: 'Insufficient permissions' });
      }
      
      // Store listId and permission in request for later use
      (req as any).listId = listId;
      (req as any).userPermission = userPermission;
      
      next();
    } catch (error) {
      console.error('Permission check error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };
}

function checkPermission(userPermission: string, requiredPermission: RequiredPermission): boolean {
  // Owner has all permissions
  if (userPermission === 'owner') {
    return true;
  }
  
  // Write permission includes read
  if (userPermission === 'write' && (requiredPermission === 'write' || requiredPermission === 'read')) {
    return true;
  }
  
  // Read permission only allows read
  if (userPermission === 'read' && requiredPermission === 'read') {
    return true;
  }
  
  return false;
}
