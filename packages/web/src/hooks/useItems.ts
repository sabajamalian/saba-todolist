import { useState, useEffect, useCallback } from 'react';
import { fetchItems, createItem, updateItem, deleteItem, toggleItem } from '../api/client';
import type { Item, CreateItemRequest, UpdateItemRequest } from '../types/lists';

interface UseItemsResult {
  items: Item[];
  loading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
  create: (data: CreateItemRequest) => Promise<Item>;
  update: (id: string, data: UpdateItemRequest) => Promise<Item>;
  remove: (id: string) => Promise<void>;
  toggle: (id: string, is_completed: boolean) => Promise<Item>;
}

export function useItems(listId: string | null): UseItemsResult {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const refetch = useCallback(async () => {
    if (!listId) {
      setItems([]);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const data = await fetchItems(listId);
      setItems(data.sort((a, b) => a.sort_order - b.sort_order));
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, [listId]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  const create = useCallback(async (data: CreateItemRequest) => {
    if (!listId) throw new Error('No list selected');
    const newItem = await createItem(listId, data);
    setItems((prev) => [...prev, newItem].sort((a, b) => a.sort_order - b.sort_order));
    return newItem;
  }, [listId]);

  const update = useCallback(async (id: string, data: UpdateItemRequest) => {
    const updatedItem = await updateItem(id, data);
    setItems((prev) => prev.map((item) => (item.id === id ? updatedItem : item)).sort((a, b) => a.sort_order - b.sort_order));
    return updatedItem;
  }, []);

  const remove = useCallback(async (id: string) => {
    await deleteItem(id);
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toggle = useCallback(async (id: string, is_completed: boolean) => {
    const updatedItem = await toggleItem(id, is_completed);
    setItems((prev) => prev.map((item) => (item.id === id ? updatedItem : item)));
    return updatedItem;
  }, []);

  return { items, loading, error, refetch, create, update, remove, toggle };
}
