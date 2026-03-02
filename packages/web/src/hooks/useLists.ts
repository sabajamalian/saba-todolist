import { useState, useEffect, useCallback } from 'react';
import { fetchLists, createList, updateList, deleteList } from '../api/client';
import type { List, CreateListRequest, UpdateListRequest } from '../types/lists';

interface UseListsResult {
  lists: List[];
  loading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
  create: (data: CreateListRequest) => Promise<List>;
  update: (id: string, data: UpdateListRequest) => Promise<List>;
  remove: (id: string) => Promise<void>;
}

export function useLists(): UseListsResult {
  const [lists, setLists] = useState<List[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const refetch = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchLists();
      setLists(data);
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refetch();
  }, [refetch]);

  const create = useCallback(async (data: CreateListRequest) => {
    const newList = await createList(data);
    setLists((prev) => [...prev, newList]);
    return newList;
  }, []);

  const update = useCallback(async (id: string, data: UpdateListRequest) => {
    const updatedList = await updateList(id, data);
    setLists((prev) => prev.map((list) => (list.id === id ? updatedList : list)));
    return updatedList;
  }, []);

  const remove = useCallback(async (id: string) => {
    await deleteList(id);
    setLists((prev) => prev.filter((list) => list.id !== id));
  }, []);

  return { lists, loading, error, refetch, create, update, remove };
}
