import { db } from '../db/connection.js';
import { listShares, users } from '../db/schema.js';
import { eq, and } from 'drizzle-orm';
import { randomUUID } from 'crypto';

export interface ShareListParams {
  listId: string;
  email: string;
  permission: 'read' | 'write';
}

export async function shareList(params: ShareListParams) {
  // Look up user by email
  const [targetUser] = await db.select().from(users).where(eq(users.email, params.email));
  
  if (!targetUser) {
    return { success: false, error: 'User not found' };
  }
  
  const now = new Date();
  
  // Check if share already exists
  const [existingShare] = await db
    .select()
    .from(listShares)
    .where(and(
      eq(listShares.listId, params.listId),
      eq(listShares.sharedWithUserId, targetUser.id)
    ));
  
  if (existingShare) {
    // Update existing share
    const [updated] = await db
      .update(listShares)
      .set({
        permission: params.permission,
        updatedAt: now,
      })
      .where(eq(listShares.id, existingShare.id))
      .returning();
    
    return { success: true, share: updated, user: targetUser };
  } else {
    // Create new share
    const shareId = randomUUID();
    const [share] = await db.insert(listShares).values({
      id: shareId,
      listId: params.listId,
      sharedWithUserId: targetUser.id,
      permission: params.permission,
      createdAt: now,
      updatedAt: now,
    }).returning();
    
    return { success: true, share, user: targetUser };
  }
}

export async function removeShare(listId: string, userId: string) {
  await db.delete(listShares).where(and(
    eq(listShares.listId, listId),
    eq(listShares.sharedWithUserId, userId)
  ));
}

export async function getListShares(listId: string) {
  const shares = await db
    .select({
      id: listShares.id,
      userId: users.id,
      email: users.email,
      name: users.name,
      avatarUrl: users.avatarUrl,
      permission: listShares.permission,
      createdAt: listShares.createdAt,
    })
    .from(listShares)
    .innerJoin(users, eq(listShares.sharedWithUserId, users.id))
    .where(eq(listShares.listId, listId));
  
  return shares;
}
