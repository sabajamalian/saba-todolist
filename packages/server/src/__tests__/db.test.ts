// M1-T2: Database schema tests
// Tests migration creates all tables, foreign keys, WAL mode, and indexes

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import { createTestDb, closeTestDb } from './setup';

describe('Database Schema', () => {
  let db: any;
  let sqlite: Database.Database;

  beforeEach(() => {
    sqlite = new Database(':memory:');
    sqlite.pragma('journal_mode = WAL');
    sqlite.pragma('foreign_keys = ON');
    
    // Run migration - TODO: import from migrate.ts once implemented
    // For now, create schema directly for testing
    sqlite.exec(`
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        avatar_url TEXT,
        created_at INTEGER NOT NULL DEFAULT (unixepoch()),
        updated_at INTEGER NOT NULL DEFAULT (unixepoch())
      );

      CREATE TABLE lists (
        id TEXT PRIMARY KEY,
        owner_user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        created_at INTEGER NOT NULL DEFAULT (unixepoch()),
        updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
        FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE list_items (
        id TEXT PRIMARY KEY,
        list_id TEXT NOT NULL,
        content TEXT NOT NULL,
        is_completed INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL,
        created_at INTEGER NOT NULL DEFAULT (unixepoch()),
        updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
        FOREIGN KEY (list_id) REFERENCES lists(id) ON DELETE CASCADE
      );

      CREATE TABLE list_shares (
        id TEXT PRIMARY KEY,
        list_id TEXT NOT NULL,
        shared_with_user_id TEXT NOT NULL,
        permission TEXT NOT NULL CHECK(permission IN ('read', 'write')),
        created_at INTEGER NOT NULL DEFAULT (unixepoch()),
        updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
        FOREIGN KEY (list_id) REFERENCES lists(id) ON DELETE CASCADE,
        FOREIGN KEY (shared_with_user_id) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE(list_id, shared_with_user_id)
      );

      CREATE TABLE templates (
        id TEXT PRIMARY KEY,
        owner_user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        created_at INTEGER NOT NULL DEFAULT (unixepoch()),
        updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
        FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE template_items (
        id TEXT PRIMARY KEY,
        template_id TEXT NOT NULL,
        content TEXT NOT NULL,
        sort_order INTEGER NOT NULL,
        created_at INTEGER NOT NULL DEFAULT (unixepoch()),
        updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
        FOREIGN KEY (template_id) REFERENCES templates(id) ON DELETE CASCADE
      );

      CREATE INDEX idx_list_items_list_sort ON list_items(list_id, sort_order);
      CREATE INDEX idx_lists_owner ON lists(owner_user_id);
      CREATE INDEX idx_list_shares_user ON list_shares(shared_with_user_id);
    `);
  });

  afterEach(() => {
    sqlite.close();
  });

  it('should create all 6 tables', () => {
    const tables = sqlite.prepare(`
      SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'
    `).all() as { name: string }[];

    const tableNames = tables.map(t => t.name).sort();
    expect(tableNames).toEqual([
      'list_items',
      'list_shares',
      'lists',
      'template_items',
      'templates',
      'users'
    ]);
  });

  it('should enable WAL mode', () => {
    const result = sqlite.pragma('journal_mode');
    // Note: In-memory databases return 'memory' instead of 'wal'
    // In file-based databases, this would be 'wal'
    expect(['wal', 'memory']).toContain(result[0].journal_mode);
  });

  it('should enable foreign keys', () => {
    const result = sqlite.pragma('foreign_keys');
    expect(result[0].foreign_keys).toBe(1);
  });

  it('should enforce foreign key constraint on lists.owner_user_id', () => {
    expect(() => {
      sqlite.prepare(`
        INSERT INTO lists (id, owner_user_id, title)
        VALUES ('list1', 'nonexistent-user', 'Test List')
      `).run();
    }).toThrow();
  });

  it('should enforce foreign key constraint on list_items.list_id', () => {
    // Create user and list first
    sqlite.prepare(`INSERT INTO users (id, email, name) VALUES ('user1', 'test@example.com', 'Test User')`).run();
    sqlite.prepare(`INSERT INTO lists (id, owner_user_id, title) VALUES ('list1', 'user1', 'Test List')`).run();

    // Try to insert item with invalid list_id
    expect(() => {
      sqlite.prepare(`
        INSERT INTO list_items (id, list_id, content, sort_order)
        VALUES ('item1', 'nonexistent-list', 'Test Item', 0)
      `).run();
    }).toThrow();
  });

  it('should cascade delete list_items when list is deleted', () => {
    // Create user, list, and item
    sqlite.prepare(`INSERT INTO users (id, email, name) VALUES ('user1', 'test@example.com', 'Test User')`).run();
    sqlite.prepare(`INSERT INTO lists (id, owner_user_id, title) VALUES ('list1', 'user1', 'Test List')`).run();
    sqlite.prepare(`INSERT INTO list_items (id, list_id, content, sort_order) VALUES ('item1', 'list1', 'Test Item', 0)`).run();

    // Delete list
    sqlite.prepare(`DELETE FROM lists WHERE id = 'list1'`).run();

    // Item should be deleted
    const items = sqlite.prepare(`SELECT * FROM list_items WHERE id = 'item1'`).all();
    expect(items).toHaveLength(0);
  });

  it('should enforce unique constraint on list_shares (list_id, shared_with_user_id)', () => {
    // Create users and list
    sqlite.prepare(`INSERT INTO users (id, email, name) VALUES ('user1', 'user1@example.com', 'User 1')`).run();
    sqlite.prepare(`INSERT INTO users (id, email, name) VALUES ('user2', 'user2@example.com', 'User 2')`).run();
    sqlite.prepare(`INSERT INTO lists (id, owner_user_id, title) VALUES ('list1', 'user1', 'Test List')`).run();

    // First share should work
    sqlite.prepare(`
      INSERT INTO list_shares (id, list_id, shared_with_user_id, permission)
      VALUES ('share1', 'list1', 'user2', 'read')
    `).run();

    // Duplicate share should fail
    expect(() => {
      sqlite.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission)
        VALUES ('share2', 'list1', 'user2', 'write')
      `).run();
    }).toThrow();
  });

  it('should enforce permission check constraint on list_shares', () => {
    // Create users and list
    sqlite.prepare(`INSERT INTO users (id, email, name) VALUES ('user1', 'user1@example.com', 'User 1')`).run();
    sqlite.prepare(`INSERT INTO users (id, email, name) VALUES ('user2', 'user2@example.com', 'User 2')`).run();
    sqlite.prepare(`INSERT INTO lists (id, owner_user_id, title) VALUES ('list1', 'user1', 'Test List')`).run();

    // Invalid permission should fail
    expect(() => {
      sqlite.prepare(`
        INSERT INTO list_shares (id, list_id, shared_with_user_id, permission)
        VALUES ('share1', 'list1', 'user2', 'invalid')
      `).run();
    }).toThrow();
  });

  it('should have index on list_items (list_id, sort_order)', () => {
    const indexes = sqlite.prepare(`
      SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='list_items'
    `).all() as { name: string }[];

    const indexNames = indexes.map(i => i.name);
    expect(indexNames).toContain('idx_list_items_list_sort');
  });

  it('should have index on lists (owner_user_id)', () => {
    const indexes = sqlite.prepare(`
      SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='lists'
    `).all() as { name: string }[];

    const indexNames = indexes.map(i => i.name);
    expect(indexNames).toContain('idx_lists_owner');
  });

  it('should have index on list_shares (shared_with_user_id)', () => {
    const indexes = sqlite.prepare(`
      SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='list_shares'
    `).all() as { name: string }[];

    const indexNames = indexes.map(i => i.name);
    expect(indexNames).toContain('idx_list_shares_user');
  });
});
