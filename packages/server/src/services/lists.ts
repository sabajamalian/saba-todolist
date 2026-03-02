import { db } from '../db/connection.js';
import { lists, listShares } from '../db/schema.js';
import { eq, or, and } from 'drizzle-orm';
import { randomUUID } from 'crypto';

export interface CreateListParams {
  ownerUserId: string;
  title: string;
}

export interface UpdateListParams {
  title: string;
}

export async function createList(params: CreateListParams) {
  const listId = randomUUID();
  const now = new Date();
  
  const [list] = await db.insert(lists).values({
    id: listId,
    ownerUserId: params.ownerUserId,
    title: params.title,
    createdAt: now,
    updatedAt: now,
  }).returning();
  
  return list;
}

export async function getListsForUser(userId: string) {
  // Get owned lists
  const ownedLists = await db.select().from(lists).where(eq(lists.ownerUserId, userId));
  
  // Get shared lists
  const sharedListsData = await db
    .select({
      list: lists,
      permission: listShares.permission,
    })
    .from(listShares)
    .innerJoin(lists, eq(listShares.listId, lists.id))
    .where(eq(listShares.sharedWithUserId, userId));
  
  // Combine and format results
  const ownedListsWithMeta = ownedLists.map((list) => ({
    ...list,
    permission: 'owner' as const,
  }));
  
  const sharedListsWithMeta = sharedListsData.map((data) => ({
    ...data.list,
    permission: data.permission,
  }));
  
  return [...ownedListsWithMeta, ...sharedListsWithMeta];
}

export async function getListById(listId: string) {
  const [list] = await db.select().from(lists).where(eq(lists.id, listId));
  return list;
}

export async function updateList(listId: string, params: UpdateListParams) {
  const now = new Date();
  
  const [updated] = await db
    .update(lists)
    .set({
      title: params.title,
      updatedAt: now,
    })
    .where(eq(lists.id, listId))
    .returning();
  
  return updated;
}

export async function deleteList(listId: string) {
  await db.delete(lists).where(eq(lists.id, listId));
}

export async function getUserPermissionForList(userId: string, listId: string): Promise<'owner' | 'read' | 'write' | null> {
  // Check if owner
  const [list] = await db.select().from(lists).where(and(eq(lists.id, listId), eq(lists.ownerUserId, userId)));
  if (list) {
    return 'owner';
  }
  
  // Check if shared
  const [share] = await db
    .select()
    .from(listShares)
    .where(and(eq(listShares.listId, listId), eq(listShares.sharedWithUserId, userId)));
  
  if (share) {
    return share.permission;
  }
  
  return null;
}
