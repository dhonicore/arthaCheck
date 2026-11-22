import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

export type Db = Database.Database;

const schemaPath = resolve(dirname(fileURLToPath(import.meta.url)), 'schema.sql');

export function createDatabase(filePath: string): Db {
  if (filePath !== ':memory:') mkdirSync(dirname(filePath), { recursive: true });

  const db = new Database(filePath);
  db.pragma('foreign_keys = ON');
  db.exec(readFileSync(schemaPath, 'utf8'));
  return db;
}

export function defaultDatabasePath(): string {
  return process.env.DATABASE_PATH
    ? resolve(process.env.DATABASE_PATH)
    : resolve(process.cwd(), 'data', 'arthacheck.db');
}

let instance: Db | undefined;

export function getDb(): Db {
  instance ??= createDatabase(defaultDatabasePath());
  return instance;
}
