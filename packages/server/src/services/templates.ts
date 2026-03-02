import { db } from '../db/connection.js';
import { templates, templateItems, lists, listItems } from '../db/schema.js';
import { eq, desc, and } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { getUserPermissionForList } from './lists.js';

export interface CreateTemplateParams {
  ownerUserId: string;
  title: string;
}

export interface UpdateTemplateParams {
  title: string;
}

export interface CreateTemplateItemParams {
  templateId: string;
  content: string;
}

export interface UpdateTemplateItemParams {
  content?: string;
  sortOrder?: number;
}

export interface ApplyTemplateParams {
  templateId: string;
  userId: string;
  target: 'new_list' | 'existing_list';
  listId?: string;
  title?: string;
}

export async function getTemplatesForUser(userId: string) {
  const userTemplates = await db
    .select()
    .from(templates)
    .where(eq(templates.ownerUserId, userId));
  
  return userTemplates;
}

export async function getTemplateById(templateId: string) {
  const [template] = await db.select().from(templates).where(eq(templates.id, templateId));
  return template;
}

export async function createTemplate(params: CreateTemplateParams) {
  const templateId = randomUUID();
  const now = new Date();
  
  const [template] = await db.insert(templates).values({
    id: templateId,
    ownerUserId: params.ownerUserId,
    title: params.title,
    createdAt: now,
    updatedAt: now,
  }).returning();
  
  return template;
}

export async function updateTemplate(templateId: string, params: UpdateTemplateParams) {
  const now = new Date();
  
  const [updated] = await db
    .update(templates)
    .set({
      title: params.title,
      updatedAt: now,
    })
    .where(eq(templates.id, templateId))
    .returning();
  
  return updated;
}

export async function deleteTemplate(templateId: string) {
  await db.delete(templates).where(eq(templates.id, templateId));
}

export async function getTemplateItems(templateId: string) {
  const items = await db
    .select()
    .from(templateItems)
    .where(eq(templateItems.templateId, templateId))
    .orderBy(templateItems.sortOrder);
  
  return items;
}

export async function createTemplateItem(params: CreateTemplateItemParams) {
  const itemId = randomUUID();
  const now = new Date();
  
  // Get the max sort order for this template
  const maxSortOrderResult = await db
    .select({ maxSort: templateItems.sortOrder })
    .from(templateItems)
    .where(eq(templateItems.templateId, params.templateId))
    .orderBy(desc(templateItems.sortOrder))
    .limit(1);
  
  const maxSortOrder = maxSortOrderResult.length > 0 ? maxSortOrderResult[0].maxSort : -1;
  const sortOrder = maxSortOrder + 1;
  
  const [item] = await db.insert(templateItems).values({
    id: itemId,
    templateId: params.templateId,
    content: params.content,
    sortOrder,
    createdAt: now,
    updatedAt: now,
  }).returning();
  
  return item;
}

export async function getTemplateItemById(itemId: string) {
  const [item] = await db.select().from(templateItems).where(eq(templateItems.id, itemId));
  return item;
}

export async function updateTemplateItem(itemId: string, params: UpdateTemplateItemParams) {
  const now = new Date();
  
  const updateData: any = {
    updatedAt: now,
  };
  
  if (params.content !== undefined) {
    updateData.content = params.content;
  }
  
  if (params.sortOrder !== undefined) {
    updateData.sortOrder = params.sortOrder;
  }
  
  const [updated] = await db
    .update(templateItems)
    .set(updateData)
    .where(eq(templateItems.id, itemId))
    .returning();
  
  return updated;
}

export async function deleteTemplateItem(itemId: string) {
  await db.delete(templateItems).where(eq(templateItems.id, itemId));
}

export async function applyTemplate(params: ApplyTemplateParams) {
  const template = await getTemplateById(params.templateId);
  if (!template) {
    return { success: false, error: 'Template not found' };
  }
  
  const templateItemsList = await getTemplateItems(params.templateId);
  
  if (params.target === 'new_list') {
    // Create a new list
    const listId = randomUUID();
    const now = new Date();
    const listTitle = params.title || template.title;
    
    const [newList] = await db.insert(lists).values({
      id: listId,
      ownerUserId: params.userId,
      title: listTitle,
      createdAt: now,
      updatedAt: now,
    }).returning();
    
    // Copy all template items to the new list
    if (templateItemsList.length > 0) {
      const itemsToInsert = templateItemsList.map((item, index) => ({
        id: randomUUID(),
        listId: newList.id,
        content: item.content,
        isCompleted: false,
        sortOrder: index,
        createdAt: now,
        updatedAt: now,
      }));
      
      await db.insert(listItems).values(itemsToInsert);
    }
    
    return { success: true, list: newList };
  } else if (params.target === 'existing_list') {
    // Append to existing list
    if (!params.listId) {
      return { success: false, error: 'List ID required for existing_list target' };
    }
    
    // Check user has write access
    const permission = await getUserPermissionForList(params.userId, params.listId);
    if (!permission || (permission !== 'owner' && permission !== 'write')) {
      return { success: false, error: 'Insufficient permissions to modify this list' };
    }
    
    // Get max sort order in target list
    const maxSortOrderResult = await db
      .select({ maxSort: listItems.sortOrder })
      .from(listItems)
      .where(eq(listItems.listId, params.listId))
      .orderBy(desc(listItems.sortOrder))
      .limit(1);
    
    const maxSortOrder = maxSortOrderResult.length > 0 ? maxSortOrderResult[0].maxSort : -1;
    
    // Insert template items
    if (templateItemsList.length > 0) {
      const now = new Date();
      const itemsToInsert = templateItemsList.map((item, index) => ({
        id: randomUUID(),
        listId: params.listId!,
        content: item.content,
        isCompleted: false,
        sortOrder: maxSortOrder + 1 + index,
        createdAt: now,
        updatedAt: now,
      }));
      
      await db.insert(listItems).values(itemsToInsert);
    }
    
    const [updatedList] = await db.select().from(lists).where(eq(lists.id, params.listId));
    
    return { success: true, list: updatedList };
  }
  
  return { success: false, error: 'Invalid target type' };
}
