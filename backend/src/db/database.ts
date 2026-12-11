import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type Database = DatabaseSync;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT    NOT NULL,
    email         TEXT    NOT NULL UNIQUE,
    password_hash TEXT    NOT NULL,
    role          TEXT    NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    created_at    TEXT    NOT NULL
  );

  -- Prices are stored in integer cents to avoid floating-point rounding errors.
  -- Codes are stored upper-cased, so the UNIQUE constraint is case-insensitive.
  CREATE TABLE IF NOT EXISTS events (
    id                 INTEGER PRIMARY KEY AUTOINCREMENT,
    code               TEXT    NOT NULL UNIQUE,
    name               TEXT    NOT NULL,
    description        TEXT    NOT NULL DEFAULT '',
    venue              TEXT    NOT NULL,
    category           TEXT    NOT NULL,
    starts_at          TEXT    NOT NULL,
    ticket_price_cents INTEGER NOT NULL CHECK (ticket_price_cents >= 0),
    seats_available    INTEGER NOT NULL CHECK (seats_available >= 0),
    created_at         TEXT    NOT NULL,
    updated_at         TEXT    NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_events_starts_at ON events (starts_at);
`;

/**
 * Opens (or creates) the SQLite database at `path` and applies the schema.
 * Pass ':memory:' for an isolated throw-away database in tests.
 */
export function createDatabase(path: string): Database {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  return db;
}
