import { useState, useEffect, useCallback } from 'react';
import {
  fetchTemplates,
  createTemplate,
  updateTemplate,
  deleteTemplate,
  fetchTemplateItems,
  createTemplateItem,
  updateTemplateItem,
  deleteTemplateItem,
  applyTemplate,
} from '../api/client';
import type {
  Template,
  TemplateItem,
  CreateTemplateRequest,
  UpdateTemplateRequest,
  CreateTemplateItemRequest,
  UpdateTemplateItemRequest,
  ApplyTemplateRequest,
  List,
} from '../types/lists';

interface UseTemplatesResult {
  templates: Template[];
  loading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
  create: (data: CreateTemplateRequest) => Promise<Template>;
  update: (id: string, data: UpdateTemplateRequest) => Promise<Template>;
  remove: (id: string) => Promise<void>;
  apply: (id: string, data: ApplyTemplateRequest) => Promise<List>;
}

export function useTemplates(): UseTemplatesResult {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const refetch = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchTemplates();
      setTemplates(data);
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refetch();
  }, [refetch]);

  const create = useCallback(async (data: CreateTemplateRequest) => {
    const newTemplate = await createTemplate(data);
    setTemplates((prev) => [...prev, newTemplate]);
    return newTemplate;
  }, []);

  const update = useCallback(async (id: string, data: UpdateTemplateRequest) => {
    const updatedTemplate = await updateTemplate(id, data);
    setTemplates((prev) =>
      prev.map((template) => (template.id === id ? updatedTemplate : template))
    );
    return updatedTemplate;
  }, []);

  const remove = useCallback(async (id: string) => {
    await deleteTemplate(id);
    setTemplates((prev) => prev.filter((template) => template.id !== id));
  }, []);

  const apply = useCallback(async (id: string, data: ApplyTemplateRequest) => {
    return await applyTemplate(id, data);
  }, []);

  return { templates, loading, error, refetch, create, update, remove, apply };
}

interface UseTemplateItemsResult {
  items: TemplateItem[];
  loading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
  create: (data: CreateTemplateItemRequest) => Promise<TemplateItem>;
  update: (id: string, data: UpdateTemplateItemRequest) => Promise<TemplateItem>;
  remove: (id: string) => Promise<void>;
}

export function useTemplateItems(templateId: string | null): UseTemplateItemsResult {
  const [items, setItems] = useState<TemplateItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const refetch = useCallback(async () => {
    if (!templateId) {
      setItems([]);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const data = await fetchTemplateItems(templateId);
      setItems(data.sort((a, b) => a.sort_order - b.sort_order));
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, [templateId]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  const create = useCallback(
    async (data: CreateTemplateItemRequest) => {
      if (!templateId) throw new Error('No template selected');
      const newItem = await createTemplateItem(templateId, data);
      setItems((prev) => [...prev, newItem].sort((a, b) => a.sort_order - b.sort_order));
      return newItem;
    },
    [templateId]
  );

  const update = useCallback(async (id: string, data: UpdateTemplateItemRequest) => {
    const updatedItem = await updateTemplateItem(id, data);
    setItems((prev) =>
      prev
        .map((item) => (item.id === id ? updatedItem : item))
        .sort((a, b) => a.sort_order - b.sort_order)
    );
    return updatedItem;
  }, []);

  const remove = useCallback(async (id: string) => {
    await deleteTemplateItem(id);
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  return { items, loading, error, refetch, create, update, remove };
}
