import { getListsForUser, getListById, getUserPermissionForList } from '../services/lists.js';
import { createItem, getItemsForList, toggleItem, getItemById } from '../services/items.js';
import { applyTemplate } from '../services/templates.js';

// MCP tool implementations - reuse service layer

export async function listLists(userId: string) {
  const lists = await getListsForUser(userId);
  return lists.map(list => ({
    id: list.id,
    title: list.title,
    permission: list.permission,
    createdAt: list.createdAt,
    updatedAt: list.updatedAt,
  }));
}

export async function getList(userId: string, listId: string) {
  const permission = await getUserPermissionForList(userId, listId);
  if (!permission) {
    throw new Error('List not found or access denied');
  }

  const list = await getListById(listId);
  if (!list) {
    throw new Error('List not found');
  }

  const items = await getItemsForList(listId);

  return {
    id: list.id,
    title: list.title,
    permission,
    items: items.map(item => ({
      id: item.id,
      content: item.content,
      isCompleted: item.isCompleted,
      sortOrder: item.sortOrder,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    })),
  };
}

export async function addListItem(userId: string, listId: string, content: string) {
  const permission = await getUserPermissionForList(userId, listId);
  if (!permission || permission === 'read') {
    throw new Error('Write permission required');
  }

  const item = await createItem({ listId, content });
  return {
    id: item.id,
    content: item.content,
    isCompleted: item.isCompleted,
    sortOrder: item.sortOrder,
  };
}

export async function toggleListItem(userId: string, itemId: string) {
  // Get the item to find its list and check permissions
  const item = await getItemById(itemId);
  if (!item) {
    throw new Error('Item not found');
  }

  const permission = await getUserPermissionForList(userId, item.listId);
  if (!permission || permission === 'read') {
    throw new Error('Write permission required');
  }
  
  const updated = await toggleItem(itemId);
  return {
    id: updated.id,
    content: updated.content,
    isCompleted: updated.isCompleted,
  };
}

export async function createListFromTemplate(
  userId: string,
  templateId: string,
  target: 'new_list' | 'existing_list',
  listId?: string,
  title?: string
) {
  const result = await applyTemplate({
    templateId,
    userId,
    target,
    listId,
    title,
  });

  return result;
}

