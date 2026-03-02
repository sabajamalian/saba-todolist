import type {
  List,
  Item,
  CreateListRequest,
  UpdateListRequest,
  CreateItemRequest,
  UpdateItemRequest,
  ListShare,
  ShareListRequest,
  Template,
  TemplateItem,
  CreateTemplateRequest,
  UpdateTemplateRequest,
  CreateTemplateItemRequest,
  UpdateTemplateItemRequest,
  ApplyTemplateRequest,
} from '../types/lists';

const API_BASE = '/api';

export async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  if (res.status === 204) return undefined as T;
  return res.json();
}

// Lists API
export async function fetchLists(): Promise<List[]> {
  return apiFetch<List[]>('/lists');
}

export async function createList(data: CreateListRequest): Promise<List> {
  return apiFetch<List>('/lists', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateList(id: string, data: UpdateListRequest): Promise<List> {
  return apiFetch<List>(`/lists/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function deleteList(id: string): Promise<void> {
  return apiFetch<void>(`/lists/${id}`, {
    method: 'DELETE',
  });
}

// Items API
export async function fetchItems(listId: string): Promise<Item[]> {
  return apiFetch<Item[]>(`/lists/${listId}/items`);
}

export async function createItem(listId: string, data: CreateItemRequest): Promise<Item> {
  return apiFetch<Item>(`/lists/${listId}/items`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateItem(id: string, data: UpdateItemRequest): Promise<Item> {
  return apiFetch<Item>(`/items/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function deleteItem(id: string): Promise<void> {
  return apiFetch<void>(`/items/${id}`, {
    method: 'DELETE',
  });
}

export async function toggleItem(id: string, is_completed: boolean): Promise<Item> {
  return updateItem(id, { is_completed });
}

// Shares API
export async function fetchShares(listId: string): Promise<ListShare[]> {
  return apiFetch<ListShare[]>(`/lists/${listId}/shares`);
}

export async function shareList(listId: string, data: ShareListRequest): Promise<ListShare> {
  return apiFetch<ListShare>(`/lists/${listId}/share`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function revokeShare(listId: string, userId: string): Promise<void> {
  return apiFetch<void>(`/lists/${listId}/share/${userId}`, {
    method: 'DELETE',
  });
}

// Templates API
export async function fetchTemplates(): Promise<Template[]> {
  return apiFetch<Template[]>('/templates');
}

export async function createTemplate(data: CreateTemplateRequest): Promise<Template> {
  return apiFetch<Template>('/templates', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateTemplate(id: string, data: UpdateTemplateRequest): Promise<Template> {
  return apiFetch<Template>(`/templates/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function deleteTemplate(id: string): Promise<void> {
  return apiFetch<void>(`/templates/${id}`, {
    method: 'DELETE',
  });
}

export async function fetchTemplateItems(templateId: string): Promise<TemplateItem[]> {
  return apiFetch<TemplateItem[]>(`/templates/${templateId}/items`);
}

export async function createTemplateItem(templateId: string, data: CreateTemplateItemRequest): Promise<TemplateItem> {
  return apiFetch<TemplateItem>(`/templates/${templateId}/items`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateTemplateItem(id: string, data: UpdateTemplateItemRequest): Promise<TemplateItem> {
  return apiFetch<TemplateItem>(`/template-items/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function deleteTemplateItem(id: string): Promise<void> {
  return apiFetch<void>(`/template-items/${id}`, {
    method: 'DELETE',
  });
}

export async function applyTemplate(templateId: string, data: ApplyTemplateRequest): Promise<List> {
  return apiFetch<List>(`/templates/${templateId}/apply`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}
