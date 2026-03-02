import { db } from '../db/connection.js';
import { listItems } from '../db/schema.js';
import { eq, and, desc } from 'drizzle-orm';
import { randomUUID } from 'crypto';

export interface CreateItemParams {
  listId: string;
  content: string;
}

export interface UpdateItemParams {
  content?: string;
  isCompleted?: boolean;
  sortOrder?: number;
}

export async function createItem(params: CreateItemParams) {
  const itemId = randomUUID();
  const now = new Date();
  
  // Get the max sort order for this list
  const maxSortOrderResult = await db
    .select({ maxSort: listItems.sortOrder })
    .from(listItems)
    .where(eq(listItems.listId, params.listId))
    .orderBy(desc(listItems.sortOrder))
    .limit(1);
  
  const maxSortOrder = maxSortOrderResult.length > 0 ? maxSortOrderResult[0].maxSort : -1;
  const sortOrder = maxSortOrder + 1;
  
  const [item] = await db.insert(listItems).values({
    id: itemId,
    listId: params.listId,
    content: params.content,
    isCompleted: false,
    sortOrder,
    createdAt: now,
    updatedAt: now,
  }).returning();
  
  return item;
}

export async function getItemsForList(listId: string) {
  const items = await db
    .select()
    .from(listItems)
    .where(eq(listItems.listId, listId))
    .orderBy(listItems.sortOrder);
  
  return items;
}

export async function getItemById(itemId: string) {
  const [item] = await db.select().from(listItems).where(eq(listItems.id, itemId));
  return item;
}

export async function updateItem(itemId: string, params: UpdateItemParams) {
  const now = new Date();
  
  const updateData: any = {
    updatedAt: now,
  };
  
  if (params.content !== undefined) {
    updateData.content = params.content;
  }
  
  if (params.isCompleted !== undefined) {
    updateData.isCompleted = params.isCompleted;
  }
  
  if (params.sortOrder !== undefined) {
    updateData.sortOrder = params.sortOrder;
  }
  
  const [updated] = await db
    .update(listItems)
    .set(updateData)
    .where(eq(listItems.id, itemId))
    .returning();
  
  return updated;
}

export async function toggleItem(itemId: string) {
  const item = await getItemById(itemId);
  if (!item) {
    throw new Error('Item not found');
  }
  
  return updateItem(itemId, { isCompleted: !item.isCompleted });
}

export async function deleteItem(itemId: string) {
  await db.delete(listItems).where(eq(listItems.id, itemId));
}
