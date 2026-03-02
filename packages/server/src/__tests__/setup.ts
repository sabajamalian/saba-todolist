// Test setup: in-memory SQLite database and test utilities

import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';

export function createTestDb(): BetterSQLite3Database {
  const sqlite = new Database(':memory:');
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  
  const db = drizzle(sqlite);
  return db;
}

export function closeTestDb(db: BetterSQLite3Database) {
  // @ts-ignore - accessing internal sqlite instance
  db.$client?.close();
}
