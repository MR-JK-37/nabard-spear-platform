import Database from 'better-sqlite3';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

let db;

export function getDb() {
  if (!db) {
    const dbPath = join(__dirname, '..', '..', 'data', 'nabard.db');
    db = new Database(dbPath);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initializeSchema();
  }
  return db;
}

function initializeSchema() {
  const schema = readFileSync(join(__dirname, 'schema.sql'), 'utf-8');
  db.exec(schema);
}

// Helper: run a query and return all rows
export function queryAll(sql, params = []) {
  return getDb().prepare(sql).all(...params);
}

// Helper: run a query and return first row
export function queryOne(sql, params = []) {
  return getDb().prepare(sql).get(...params);
}

// Helper: run an insert/update and return result info
export function run(sql, params = []) {
  return getDb().prepare(sql).run(...params);
}

// Helper: run multiple statements in a transaction
export function transaction(fn) {
  const tx = getDb().transaction(fn);
  return tx();
}

export default { getDb, queryAll, queryOne, run, transaction };
