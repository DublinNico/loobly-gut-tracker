/**
 * @jest-environment node
 */
/// <reference types="node" />
// ^ Tells TypeScript to load Node's types (node:sqlite, node:fs, __dirname)
//   for this file only. They're already installed with Expo's tooling.
// ^ This test runs in plain Node (not the phone-like test setup), because it
//   uses Node's built-in SQLite (`node:sqlite`) to run our REAL SQL.
//
// It checks, in CI, things a typo in SQL would otherwise only show on a phone:
// - db/schema.sql loads, and db/migrations.ts builds exactly the same tables
// - the CHECK rules refuse bad data (Bristol 0/8, the "nothing passed" rule)
// - the queries in db/queries.ts work, and soft-deleted rows are hidden
import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { MIGRATIONS } from '@/db/migrations';
import { SQL, stoolFromRow, stoolInsertParams, type StoolRow } from '@/db/queries';
import { pendingMigrations } from '@/lib/migrate';
import { makeSeedStools } from '@/lib/seedStools';
import { NO_SYMPTOMS, type NewStool } from '@/lib/stool';

const SCHEMA_SQL = readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');
const NOW = new Date('2026-12-24T10:00:00.000Z');

/** A fresh in-memory database built the way the app builds it: by migrations. */
function migratedDb(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  for (const m of pendingMigrations(0, MIGRATIONS)) {
    db.exec(m.sql);
    db.exec(`PRAGMA user_version = ${m.version}`);
  }
  return db;
}

/**
 * The tables and indexes in a database, with comments and spacing removed,
 * so two databases can be compared regardless of formatting.
 */
function shape(db: DatabaseSync): string[] {
  const rows = db
    .prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY type, name")
    .all() as { sql: string }[];
  return rows.map((r) => r.sql.replace(/--[^\n]*/g, '').replace(/\s+/g, ' ').trim());
}

/** Inserts one entry with the app's own SQL and values. */
function insert(db: DatabaseSync, id: string, input: NewStool): void {
  db.prepare(SQL.insertStool).run(...stoolInsertParams(id, input, NOW));
}

/** Inserts a row with raw values, to try things TypeScript would block. */
function insertRaw(db: DatabaseSync, passed: number, bristol: number | null): void {
  const params = stoolInsertParams('raw', { passed: false, loggedAt: NOW, symptoms: NO_SYMPTOMS }, NOW);
  params[2] = passed;
  params[3] = bristol;
  db.prepare(SQL.insertStool).run(...params);
}

const count = (db: DatabaseSync) => (db.prepare(SQL.countLiveStools).get() as { count: number }).count;

describe('schema', () => {
  it('db/schema.sql loads in real SQLite', () => {
    const db = new DatabaseSync(':memory:');
    expect(() => db.exec(SCHEMA_SQL)).not.toThrow();
  });

  it('TC-EN04-01 migrations build exactly the same tables and indexes as schema.sql', () => {
    const fromSchema = new DatabaseSync(':memory:');
    fromSchema.exec(SCHEMA_SQL);
    expect(shape(migratedDb())).toEqual(shape(fromSchema));
  });

  it('TC-EN04-01 ends on the latest version number', () => {
    const row = migratedDb().prepare('PRAGMA user_version').get() as { user_version: number };
    expect(row.user_version).toBe(MIGRATIONS.length);
  });
});

describe('stool_log rules (CHECK)', () => {
  it.each([1, 7])('TC-EN04-06 accepts Bristol %i (the edges)', (bristol) => {
    expect(() => insertRaw(migratedDb(), 1, bristol)).not.toThrow();
  });

  it.each([0, 8])('TC-EN04-06 refuses Bristol %i', (bristol) => {
    expect(() => insertRaw(migratedDb(), 1, bristol)).toThrow(/CHECK/);
  });

  it('TC-EN04-07 refuses "passed" without a Bristol type', () => {
    expect(() => insertRaw(migratedDb(), 1, null)).toThrow(/CHECK/);
  });

  it('TC-EN04-07 refuses "nothing passed" WITH a Bristol type', () => {
    expect(() => insertRaw(migratedDb(), 0, 4)).toThrow(/CHECK/);
  });

  it('accepts "Tried, nothing passed" with straining', () => {
    const db = migratedDb();
    insert(db, 'a', { passed: false, loggedAt: NOW, symptoms: { ...NO_SYMPTOMS, straining: true } });
    const row = db.prepare('SELECT passed, bristol_type, straining FROM stool_log').get();
    expect(row).toEqual({ passed: 0, bristol_type: null, straining: 1 });
  });
});

describe('queries', () => {
  it('saves every field, with a blank note stored as NULL', () => {
    const db = migratedDb();
    insert(db, 'a', {
      passed: true,
      bristolType: 4,
      loggedAt: NOW,
      symptoms: { ...NO_SYMPTOMS, urgency: true, mucus: true },
      note: '   ',
    });
    const row = db.prepare('SELECT * FROM stool_log').get();
    expect(row).toMatchObject({
      id: 'a',
      logged_at: '2026-12-24T10:00:00.000Z',
      passed: 1,
      bristol_type: 4,
      urgency: 1,
      mucus: 1,
      blood: 0,
      note: null,
      deleted_at: null,
    });
  });

  it('TC-EN04-08 soft delete hides the row from counts but keeps it', () => {
    const db = migratedDb();
    insert(db, 'a', { passed: true, bristolType: 3, loggedAt: NOW, symptoms: NO_SYMPTOMS });
    insert(db, 'b', { passed: true, bristolType: 4, loggedAt: NOW, symptoms: NO_SYMPTOMS });
    expect(count(db)).toBe(2);

    db.prepare(SQL.softDeleteStool).run(NOW.toISOString(), NOW.toISOString(), 'a');
    expect(count(db)).toBe(1);
    // Still there, just marked: undo never destroys data.
    const total = db.prepare('SELECT COUNT(*) AS n FROM stool_log').get() as { n: number };
    expect(total.n).toBe(2);
  });

  it('undoing twice keeps the first deleted time', () => {
    const db = migratedDb();
    insert(db, 'a', { passed: true, bristolType: 3, loggedAt: NOW, symptoms: NO_SYMPTOMS });
    db.prepare(SQL.softDeleteStool).run('2026-12-24T10:00:01.000Z', '2026-12-24T10:00:01.000Z', 'a');
    db.prepare(SQL.softDeleteStool).run('2026-12-24T11:00:00.000Z', '2026-12-24T11:00:00.000Z', 'a');
    const row = db.prepare('SELECT deleted_at FROM stool_log').get() as { deleted_at: string };
    expect(row.deleted_at).toBe('2026-12-24T10:00:01.000Z');
  });

  it('TC-FR01-08 getStool reads back the SavedStool fields (id, passed, type, symptoms, undone), for passed and nothing-passed entries', () => {
    const db = migratedDb();
    const symptoms = { straining: true, pain: false, urgency: true, blood: false, mucus: true, black: false };
    insert(db, 'a', { passed: true, bristolType: 6, loggedAt: NOW, symptoms });
    insert(db, 'b', { passed: false, loggedAt: NOW, symptoms: { ...NO_SYMPTOMS, black: true } });

    const a = stoolFromRow(db.prepare(SQL.getStool).get('a') as StoolRow);
    expect(a).toEqual({ id: 'a', passed: true, bristolType: 6, symptoms, deleted: false });
    const b = stoolFromRow(db.prepare(SQL.getStool).get('b') as StoolRow);
    expect(b).toEqual({ id: 'b', passed: false, bristolType: null, symptoms: { ...NO_SYMPTOMS, black: true }, deleted: false });
  });

  it('TC-FR01-10 getLiveStool finds a live entry but not an undone or unknown one (Saved never offers Undo twice)', () => {
    const db = migratedDb();
    insert(db, 'a', { passed: true, bristolType: 4, loggedAt: NOW, symptoms: NO_SYMPTOMS });
    expect(stoolFromRow(db.prepare(SQL.getLiveStool).get('a') as StoolRow).id).toBe('a');
    db.prepare(SQL.softDeleteStool).run(NOW.toISOString(), NOW.toISOString(), 'a');
    expect(db.prepare(SQL.getLiveStool).get('a')).toBeUndefined();
    expect(db.prepare(SQL.getLiveStool).get('nope')).toBeUndefined();
  });

  it('TC-FR06-01 getStool still finds an undone entry, marked deleted (for Undo pre-fill)', () => {
    const db = migratedDb();
    insert(db, 'a', { passed: true, bristolType: 4, loggedAt: NOW, symptoms: NO_SYMPTOMS });
    db.prepare(SQL.softDeleteStool).run(NOW.toISOString(), NOW.toISOString(), 'a');
    expect(stoolFromRow(db.prepare(SQL.getStool).get('a') as StoolRow).deleted).toBe(true);
    expect(db.prepare(SQL.getStool).get('nope')).toBeUndefined();
  });

  it('TC-EN04-10 every fake seed entry passes the database rules', () => {
    const db = migratedDb();
    const entries = makeSeedStools(NOW, 14, () => 0.5);
    entries.forEach((e, i) => insert(db, `seed-${i}`, e));
    expect(count(db)).toBe(entries.length);
  });
});
