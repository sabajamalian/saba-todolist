import { db } from '../db/connection.js';
import { users } from '../db/schema.js';
import { eq } from 'drizzle-orm';

// MCP authentication - validates session or Bearer token
// For now, we'll support Bearer tokens that match user IDs (simple auth for MVP)
// In production, this should validate JWT tokens or session tokens

export interface MCPAuthResult {
  authenticated: boolean;
  userId?: string;
  error?: string;
}

export async function authenticateMCPRequest(authHeader: string | undefined): Promise<MCPAuthResult> {
  if (!authHeader) {
    return { authenticated: false, error: 'Missing Authorization header' };
  }

  // Expected format: "Bearer <token>"
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return { authenticated: false, error: 'Invalid Authorization header format' };
  }

  const token = parts[1];
  
  // For MVP: token is the user's email
  // In production: validate JWT or session token
  const [user] = await db.select().from(users).where(eq(users.email, token));
  
  if (!user) {
    return { authenticated: false, error: 'Invalid token' };
  }

  return { authenticated: true, userId: user.id };
}
