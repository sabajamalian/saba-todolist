export interface User {
  id: string;
  email: string;
  name: string;
  avatar_url?: string;
}

export interface AuthContextValue {
  user: User | null;
  loading: boolean;
  error: Error | null;
  logout: () => Promise<void>;
}
