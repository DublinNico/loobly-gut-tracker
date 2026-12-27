/// <reference types="node" />
// A real SQLite database for tests, shaped like expo-sqlite's SQLiteDatabase.
//
// Why? Integration tests render the REAL screens, which call db/db.ts, which
// calls db.runAsync / db.getFirstAsync. On a phone those come from
// expo-sqlite; in Jest there's no phone, so this adapter passes the same SQL
// to Node's built-in SQLite instead. The SQL, the tables (built by the real
// migrations) and the CHECK rules are all the real ones.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

import { MIGRATIONS } from '@/db/migrations';
import { pendingMigrations } from '@/lib/migrate';

type Params = SQLInputValue[];

/** The methods our db/ code uses, implemented on Node's SQLite. */
export type TestDb = {
  /** Hand this to code that expects an expo-sqlite database. */
  asExpo: SQLiteDatabase;
  /** Direct access, for the test's own checks ("is the row there?"). */
  raw: DatabaseSync;
};

/** A fresh in-memory database, built by the app's real migrations. */
export function createTestDb(): TestDb {
  const raw = new DatabaseSync(':memory:');
  for (const m of pendingMigrations(0, MIGRATIONS)) {
    raw.exec(m.sql);
    raw.exec(`PRAGMA user_version = ${m.version}`);
  }

  // `async` makes each method return a Promise, like expo-sqlite's do.
  const adapter = {
    async runAsync(sql: string, params: Params = []) {
      const r = raw.prepare(sql).run(...params);
      return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
    },
    async getFirstAsync(sql: string, params: Params = []) {
      return raw.prepare(sql).get(...params) ?? null;
    },
    async getAllAsync(sql: string, params: Params = []) {
      return raw.prepare(sql).all(...params);
    },
    async execAsync(sql: string) {
      raw.exec(sql);
    },
    // Like expo-sqlite: all or nothing. A failure rolls everything back.
    async withTransactionAsync(task: () => Promise<void>) {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
  // Only the methods above exist; anything else would fail loudly in a test.
  return { asExpo: adapter as unknown as SQLiteDatabase, raw };
}
