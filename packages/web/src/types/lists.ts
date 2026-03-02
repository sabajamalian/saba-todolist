export interface List {
  id: string;
  title: string;
  owner_user_id: string;
  is_shared?: boolean;
  created_at: string;
  updated_at: string;
}

export interface Item {
  id: string;
  content: string;
  is_completed: boolean;
  sort_order: number;
}

export interface CreateListRequest {
  title: string;
}

export interface UpdateListRequest {
  title: string;
}

export interface CreateItemRequest {
  content: string;
}

export interface UpdateItemRequest {
  content?: string;
  is_completed?: boolean;
  sort_order?: number;
}

export interface ListShare {
  id: string;
  list_id: string;
  shared_with_user_id: string;
  shared_with_user_email: string;
  shared_with_user_name: string;
  permission: 'read' | 'write';
  created_at: string;
}

export interface ShareListRequest {
  email: string;
  permission: 'read' | 'write';
}

export interface Template {
  id: string;
  title: string;
  owner_user_id: string;
  created_at: string;
  updated_at: string;
}

export interface TemplateItem {
  id: string;
  template_id: string;
  content: string;
  sort_order: number;
}

export interface CreateTemplateRequest {
  title: string;
}

export interface UpdateTemplateRequest {
  title: string;
}

export interface CreateTemplateItemRequest {
  content: string;
}

export interface UpdateTemplateItemRequest {
  content?: string;
  sort_order?: number;
}

export interface ApplyTemplateRequest {
  target: 'new_list' | 'existing_list';
  list_id?: string;
  title?: string;
}
