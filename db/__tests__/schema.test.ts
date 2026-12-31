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
import {
  LOCAL_DAY_SQL,
  SQL,
  stoolFromRow,
  stoolInsertParams,
  stoolUpdateParams,
  timelineFromRow,
  type StoolRow,
  type TimelineRow,
  mealFromRow,
  mealInsertParams,
  mealUpdateParams,
  type MealRow,
  refluxFromRow,
  refluxInsertParams,
  refluxUpdateParams,
  type RefluxRow,
  waterInsertParams,
} from '@/db/queries';
import type { NewReflux } from '@/lib/reflux';
import type { NewMeal } from '@/lib/meal';
import { localDay } from '@/lib/localDay';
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
  // Spaces around commas and brackets are dropped too: SQLite writes a column
  // added by ALTER TABLE as "updated_at TEXT NOT NULL , water_goal_ml …".
  return rows.map((r) =>
    r.sql
      .replace(/--[^\n]*/g, '')
      .replace(/\s+/g, ' ')
      .replace(/\s*([,()])\s*/g, '$1')
      .trim(),
  );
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

// ---------------------------------------------------------------------------
// Stage 3b: data quality (EN-05)
// ---------------------------------------------------------------------------

/** Inserts with an explicit UTC offset, as a phone in that time zone would. */
function insertAt(db: DatabaseSync, id: string, loggedAt: string, offset: number | null, passed = true): void {
  const input: NewStool = passed
    ? { passed: true, bristolType: 4, loggedAt: new Date(loggedAt), symptoms: NO_SYMPTOMS }
    : { passed: false, loggedAt: new Date(loggedAt), symptoms: NO_SYMPTOMS };
  const params = stoolInsertParams(id, input, NOW, 0);
  params[params.length - 1] = offset; // NULL is allowed: rows from before v2
  db.prepare(SQL.insertStool).run(...params);
}

describe('EN-05 migration v2 (UTC offset)', () => {
  it('TC-EN05-08 upgrades a v1 database keeping every row, live and undone, with the offset NULL', () => {
    const db = new DatabaseSync(':memory:');
    db.exec(MIGRATIONS[0].sql);
    db.exec('PRAGMA user_version = 1');
    const v1Insert = db.prepare(
      `INSERT INTO stool_log (id, logged_at, passed, bristol_type, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    v1Insert.run('live', '2026-12-20T09:00:00.000Z', 1, 4, NOW.toISOString(), NOW.toISOString(), null);
    v1Insert.run('undone', '2026-12-21T09:00:00.000Z', 1, 6, NOW.toISOString(), NOW.toISOString(), '2026-12-21T09:01:00.000Z');
    v1Insert.run('nothing', '2026-12-22T09:00:00.000Z', 0, null, NOW.toISOString(), NOW.toISOString(), null);

    for (const m of pendingMigrations(1, MIGRATIONS)) {
      db.exec(m.sql);
      db.exec(`PRAGMA user_version = ${m.version}`);
    }

    const rows = db.prepare('SELECT id, bristol_type, deleted_at, utc_offset_min FROM stool_log ORDER BY id').all();
    expect(rows).toEqual([
      { id: 'live', bristol_type: 4, deleted_at: null, utc_offset_min: null },
      { id: 'nothing', bristol_type: null, deleted_at: null, utc_offset_min: null },
      { id: 'undone', bristol_type: 6, deleted_at: '2026-12-21T09:01:00.000Z', utc_offset_min: null },
    ]);
    expect(count(db)).toBe(2);
    // ...and the upgraded file has exactly the same shape as a fresh install.
    expect(shape(db)).toEqual(shape(migratedDb()));
  });

  it.each([330, 345, -720, 840, 0])('TC-EN05-02 accepts offset %i', (offset) => {
    expect(() => insertAt(migratedDb(), 'a', '2026-12-24T10:00:00.000Z', offset)).not.toThrow();
  });

  it.each([900, -721])('TC-EN05-02 refuses offset %i (no such time zone)', (offset) => {
    expect(() => insertAt(migratedDb(), 'a', '2026-12-24T10:00:00.000Z', offset)).toThrow(/CHECK/);
  });

  it('the insert saves the offset it is given', () => {
    const db = migratedDb();
    db.prepare(SQL.insertStool).run(
      ...stoolInsertParams('a', { passed: true, bristolType: 4, loggedAt: NOW, symptoms: NO_SYMPTOMS }, NOW, 60),
    );
    expect(db.prepare('SELECT utc_offset_min FROM stool_log').get()).toEqual({ utc_offset_min: 60 });
  });

  it('TC-EN05-09 every log table (one with logged_at) has utc_offset_min, created_at, updated_at and deleted_at', () => {
    const db = migratedDb();
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
      .all() as { name: string }[];
    const logTables = tables
      .map(({ name }) => ({
        name,
        columns: (db.prepare(`PRAGMA table_info(${name})`).all() as { name: string }[]).map((c) => c.name),
      }))
      .filter((t) => t.columns.includes('logged_at'));

    expect(logTables.length).toBeGreaterThan(0); // stool_log at least
    for (const t of logTables) {
      for (const required of ['id', 'utc_offset_min', 'created_at', 'updated_at', 'deleted_at']) {
        expect(`${t.name}.${t.columns.includes(required) ? required : 'MISSING ' + required}`).toBe(
          `${t.name}.${required}`,
        );
      }
    }
  });
});

describe('EN-05 local day in SQL', () => {
  const cases: [string, string, number | null][] = [
    ['midnight-utc', '2026-12-25T00:00:00.000Z', 0],
    ['last-second', '2026-12-24T23:59:59.999Z', 0],
    ['dublin-summer', '2026-06-30T23:30:00.000Z', 60],
    ['new-york', '2026-12-26T03:00:00.000Z', -300],
    ['india', '2026-01-01T18:30:00.000Z', 330],
    ['nepal', '2026-01-01T18:14:59.000Z', 345],
    ['utc-12', '2026-01-01T11:59:00.000Z', -720],
    ['utc+14', '2026-01-01T10:00:00.000Z', 840],
    ['before-v2', '2026-06-30T23:30:00.000Z', null],
  ];

  it('TC-EN05-01 LOCAL_DAY_SQL gives the same day as localDay() for every row', () => {
    const db = migratedDb();
    for (const [id, at, offset] of cases) insertAt(db, id, at, offset);
    const rows = db.prepare(`SELECT id, logged_at, utc_offset_min, ${LOCAL_DAY_SQL} AS day FROM stool_log`).all() as {
      id: string;
      logged_at: string;
      utc_offset_min: number | null;
      day: string;
    }[];
    expect(rows).toHaveLength(cases.length);
    for (const r of rows) expect(`${r.id} ${r.day}`).toBe(`${r.id} ${localDay(r.logged_at, r.utc_offset_min)}`);
  });

  it('TC-EN05-07 lastLoggedPooDay: local day of the latest real poo; ignores "nothing passed" and undone', () => {
    const db = migratedDb();
    const last = () => (db.prepare(SQL.lastLoggedPooDay).get() as { day: string | null }).day;
    expect(last()).toBeNull();

    insertAt(db, 'old', '2026-12-20T09:00:00.000Z', 0);
    insertAt(db, 'tried', '2026-12-24T09:00:00.000Z', 0, false);
    expect(last()).toBe('2026-12-20');

    insertAt(db, 'late', '2026-12-22T23:30:00.000Z', 60); // local 00:30 on the 23rd
    expect(last()).toBe('2026-12-23');

    db.prepare(SQL.softDeleteStool).run(NOW.toISOString(), NOW.toISOString(), 'late');
    expect(last()).toBe('2026-12-20');
  });
});

// ---------------------------------------------------------------------------
// Stage 4: Today timeline, edit and delete
// ---------------------------------------------------------------------------

describe('Today timeline queries', () => {
  // The range dayRange() gives for local 2026-12-26.
  const RANGE = ['2026-12-25T10:00:00.000Z', '2026-12-27T12:00:00.000Z', '2026-12-26'] as const;
  const list = (db: DatabaseSync) =>
    (db.prepare(SQL.listStoolsForDay).all(...RANGE) as TimelineRow[]).map(timelineFromRow);

  it('TC-FR12-01 lists only live entries on that LOCAL day, newest first', () => {
    const db = migratedDb();
    insertAt(db, 'morning', '2026-12-26T08:00:00.000Z', 0);
    insertAt(db, 'evening', '2026-12-26T20:00:00.000Z', 0);
    insertAt(db, 'yesterday', '2026-12-25T23:59:00.000Z', 0);
    insertAt(db, 'nz', '2026-12-26T10:30:00.000Z', 780); // 23:30 local on the 26th
    insertAt(db, 'nz-next', '2026-12-26T11:30:00.000Z', 780); // 00:30 local on the 27th
    insertAt(db, 'undone', '2026-12-26T09:00:00.000Z', 0);
    db.prepare(SQL.softDeleteStool).run(NOW.toISOString(), NOW.toISOString(), 'undone');

    const entries = list(db);
    expect(entries.map((e) => e.id)).toEqual(['evening', 'nz', 'morning']);
    expect(entries[1]).toMatchObject({ loggedAt: '2026-12-26T10:30:00.000Z', offsetMin: 780, passed: true });
  });

  it('TC-FR12-01 an empty day lists nothing', () => {
    expect(list(migratedDb())).toEqual([]);
  });

  it('TC-FR06-03 update changes the choices but keeps the time and offset', () => {
    const db = migratedDb();
    insertAt(db, 'a', '2026-12-26T08:00:00.000Z', 60);
    const changes = db
      .prepare(SQL.updateStool)
      .run(
        ...stoolUpdateParams(
          'a',
          { passed: true, bristolType: 6, loggedAt: new Date('2030-01-01'), symptoms: { ...NO_SYMPTOMS, urgency: true } },
          new Date('2026-12-26T12:00:00.000Z'),
        ),
      ).changes;
    expect(Number(changes)).toBe(1);
    const row = db.prepare('SELECT * FROM stool_log').get();
    expect(row).toMatchObject({
      logged_at: '2026-12-26T08:00:00.000Z',
      utc_offset_min: 60,
      bristol_type: 6,
      urgency: 1,
      updated_at: '2026-12-26T12:00:00.000Z',
      deleted_at: null,
    });
  });

  it('TC-FR06-03 update can switch to "Tried, nothing passed" (type cleared, rules kept)', () => {
    const db = migratedDb();
    insertAt(db, 'a', '2026-12-26T08:00:00.000Z', 0);
    db.prepare(SQL.updateStool).run(...stoolUpdateParams('a', { passed: false, loggedAt: NOW, symptoms: NO_SYMPTOMS }, NOW));
    expect(db.prepare('SELECT passed, bristol_type FROM stool_log').get()).toEqual({ passed: 0, bristol_type: null });
  });

  it('TC-FR06-03 an undone entry is never changed', () => {
    const db = migratedDb();
    insertAt(db, 'a', '2026-12-26T08:00:00.000Z', 0);
    db.prepare(SQL.softDeleteStool).run(NOW.toISOString(), NOW.toISOString(), 'a');
    const r = db
      .prepare(SQL.updateStool)
      .run(...stoolUpdateParams('a', { passed: true, bristolType: 7, loggedAt: NOW, symptoms: NO_SYMPTOMS }, NOW));
    expect(Number(r.changes)).toBe(0);
    expect(db.prepare('SELECT bristol_type FROM stool_log').get()).toEqual({ bristol_type: 4 });
  });
});

// ---------------------------------------------------------------------------
// Stage 5: meals (FR-02)
// ---------------------------------------------------------------------------

describe('meal tables (migration v3)', () => {
  const meal = (over: Partial<NewMeal> = {}): NewMeal => ({
    loggedAt: new Date('2026-12-26T12:30:00.000Z'),
    mealType: 'lunch',
    tags: ['dairy', 'spicy'],
    description: 'curry',
    ...over,
  });
  /** Saves a meal and its tags the way db.ts does (in one transaction). */
  function addMeal(db: DatabaseSync, id: string, m: NewMeal = meal(), offset = 0) {
    db.exec('BEGIN');
    db.prepare(SQL.insertMeal).run(...mealInsertParams(id, m, NOW, offset));
    for (const t of m.tags) db.prepare(SQL.insertMealTag).run(id, t);
    db.exec('COMMIT');
  }
  const read = (db: DatabaseSync, sql: string, id: string) => {
    const row = db.prepare(sql).get(id) as MealRow | undefined;
    return row ? mealFromRow(row) : undefined;
  };

  it('TC-FR02-02 upgrading a v2 database keeps every stool row and adds the meal tables', () => {
    const db = new DatabaseSync(':memory:');
    for (const m of MIGRATIONS.slice(0, 2)) {
      db.exec(m.sql);
      db.exec(`PRAGMA user_version = ${m.version}`);
    }
    insertAt(db, 'live', '2026-12-26T08:00:00.000Z', 0);
    insertAt(db, 'undone', '2026-12-26T09:00:00.000Z', 0);
    db.prepare(SQL.softDeleteStool).run(NOW.toISOString(), NOW.toISOString(), 'undone');
    for (const m of pendingMigrations(2, MIGRATIONS)) {
      db.exec(m.sql);
      db.exec(`PRAGMA user_version = ${m.version}`);
    }
    expect(db.prepare('SELECT id, deleted_at IS NOT NULL AS gone FROM stool_log ORDER BY id').all()).toEqual([
      { id: 'live', gone: 0 },
      { id: 'undone', gone: 1 },
    ]);
    expect(shape(db)).toEqual(shape(migratedDb()));
  });

  it('TC-FR02-06 upgrading a v3 database keeps every meal and its tags, and adds the favourite tables', () => {
    const db = new DatabaseSync(':memory:');
    for (const m of MIGRATIONS.slice(0, 3)) {
      db.exec(m.sql);
      db.exec(`PRAGMA user_version = ${m.version}`);
    }
    addMeal(db, 'm1');
    addMeal(db, 'm2', meal({ mealType: 'snack', tags: [] }));
    db.prepare(SQL.softDeleteMeal).run(NOW.toISOString(), NOW.toISOString(), 'm2');
    for (const m of pendingMigrations(3, MIGRATIONS)) {
      db.exec(m.sql);
      db.exec(`PRAGMA user_version = ${m.version}`);
    }
    expect(read(db, SQL.getLiveMeal, 'm1')).toMatchObject({ tags: ['dairy', 'spicy'], deleted: false });
    expect(read(db, SQL.getMeal, 'm2')).toMatchObject({ mealType: 'snack', deleted: true });
    expect(shape(db)).toEqual(shape(migratedDb()));
  });

  it('TC-FR02-06 a favourite needs a real name and one of the four meal types; no tag twice', () => {
    const db = migratedDb();
    const t = NOW.toISOString();
    expect(() => db.prepare(SQL.insertFavourite).run('f0', '   ', 'lunch', t, t, t)).toThrow(/CHECK/);
    expect(() => db.prepare(SQL.insertFavourite).run('f0', 'Toast', 'brunch', t, t, t)).toThrow(/CHECK/);
    db.prepare(SQL.insertFavourite).run('f1', 'Toast', 'breakfast', t, t, t);
    db.prepare(SQL.insertFavouriteTag).run('f1', 'gluten');
    expect(() => db.prepare(SQL.insertFavouriteTag).run('f1', 'gluten')).toThrow(/UNIQUE|PRIMARY/);
  });

  it('TC-FR02-01 a meal and its tags round-trip (tags in screen order)', () => {
    const db = migratedDb();
    addMeal(db, 'm1');
    expect(read(db, SQL.getLiveMeal, 'm1')).toEqual({
      id: 'm1',
      loggedAt: '2026-12-26T12:30:00.000Z',
      offsetMin: 0,
      mealType: 'lunch',
      description: 'curry',
      tags: ['dairy', 'spicy'],
      deleted: false,
    });
  });

  it('TC-FR02-01 refuses an unknown meal type and the same tag twice on one meal', () => {
    const db = migratedDb();
    const params = mealInsertParams('bad', meal(), NOW, 0);
    params[3] = 'brunch';
    expect(() => db.prepare(SQL.insertMeal).run(...params)).toThrow(/CHECK/);
    addMeal(db, 'm1', meal({ tags: ['dairy'] }));
    expect(() => db.prepare(SQL.insertMealTag).run('m1', 'dairy')).toThrow(/UNIQUE|PRIMARY/);
  });

  it('TC-FR02-03 "lying down within 3h" is stored as a tag Insights can count', () => {
    const db = migratedDb();
    addMeal(db, 'm1', meal({ tags: ['lying_down_3h', 'large_meal'] }));
    const n = db.prepare("SELECT COUNT(*) AS n FROM meal_tag WHERE tag = 'lying_down_3h'").get() as { n: number };
    expect(n.n).toBe(1);
  });

  it('TC-FR06-03 editing a meal changes type, description and tags, never its time', () => {
    const db = migratedDb();
    addMeal(db, 'm1', meal(), 60);
    const changed = meal({ mealType: 'dinner', tags: ['mint'], description: null, loggedAt: new Date('2030-01-01') });
    db.exec('BEGIN');
    expect(Number(db.prepare(SQL.updateMeal).run(...mealUpdateParams('m1', changed, NOW)).changes)).toBe(1);
    db.prepare(SQL.deleteMealTags).run('m1');
    db.prepare(SQL.insertMealTag).run('m1', 'mint');
    db.exec('COMMIT');
    expect(read(db, SQL.getLiveMeal, 'm1')).toMatchObject({
      loggedAt: '2026-12-26T12:30:00.000Z',
      offsetMin: 60,
      mealType: 'dinner',
      description: null,
      tags: ['mint'],
    });
  });

  it('TC-FR06-03 an undone meal is never updated, and stays readable for Undo pre-fill', () => {
    const db = migratedDb();
    addMeal(db, 'm1');
    db.prepare(SQL.softDeleteMeal).run(NOW.toISOString(), NOW.toISOString(), 'm1');
    expect(Number(db.prepare(SQL.updateMeal).run(...mealUpdateParams('m1', meal({ mealType: 'snack' }), NOW)).changes)).toBe(0);
    expect(read(db, SQL.getLiveMeal, 'm1')).toBeUndefined();
    expect(read(db, SQL.getMeal, 'm1')).toMatchObject({ mealType: 'lunch', deleted: true, tags: ['dairy', 'spicy'] });
  });

  it("TC-FR12-01 today's meals: live, on the LOCAL day, newest first", () => {
    const db = migratedDb();
    addMeal(db, 'breakfast', meal({ loggedAt: new Date('2026-12-26T08:00:00.000Z'), mealType: 'breakfast' }));
    addMeal(db, 'dinner', meal({ loggedAt: new Date('2026-12-26T19:00:00.000Z'), mealType: 'dinner' }));
    addMeal(db, 'yesterday', meal({ loggedAt: new Date('2026-12-25T20:00:00.000Z') }));
    addMeal(db, 'nz-late', meal({ loggedAt: new Date('2026-12-26T11:30:00.000Z') }), 780); // 00:30 on the 27th
    addMeal(db, 'gone', meal({ loggedAt: new Date('2026-12-26T12:00:00.000Z') }));
    db.prepare(SQL.softDeleteMeal).run(NOW.toISOString(), NOW.toISOString(), 'gone');
    const rows = db
      .prepare(SQL.listMealsForDay)
      .all('2026-12-25T10:00:00.000Z', '2026-12-27T12:00:00.000Z', '2026-12-26') as MealRow[];
    expect(rows.map((r) => r.id)).toEqual(['dinner', 'breakfast']);
  });

  it('TC-EN05-09 meal_log follows the log-table rule (checked by the convention test too)', () => {
    const cols = (migratedDb().prepare('PRAGMA table_info(meal_log)').all() as { name: string }[]).map((c) => c.name);
    expect(cols).toEqual(expect.arrayContaining(['id', 'logged_at', 'utc_offset_min', 'created_at', 'updated_at', 'deleted_at']));
  });
});

// ---------------------------------------------------------------------------
// Stage 6: heartburn / reflux (FR-03)
// ---------------------------------------------------------------------------

describe('heartburn tables (migration v5)', () => {
  const episode = (over: Partial<NewReflux> = {}): NewReflux => ({
    loggedAt: new Date('2026-12-26T21:00:00.000Z'),
    severity: 3,
    tags: ['burning_chest', 'antacid'],
    ...over,
  });
  /** Saves an entry and its tags the way db.ts does (in one transaction). */
  function addReflux(db: DatabaseSync, id: string, r: NewReflux = episode(), offset = 0) {
    db.exec('BEGIN');
    db.prepare(SQL.insertReflux).run(...refluxInsertParams(id, r, NOW, offset));
    for (const t of r.tags) db.prepare(SQL.insertRefluxTag).run(id, t);
    db.exec('COMMIT');
  }
  const read = (db: DatabaseSync, sql: string, id: string) => {
    const row = db.prepare(sql).get(id) as RefluxRow | undefined;
    return row ? refluxFromRow(row) : undefined;
  };

  it('TC-FR03-06 upgrading a v4 database keeps every stool, meal and favourite, and adds the heartburn tables', () => {
    const db = new DatabaseSync(':memory:');
    for (const m of MIGRATIONS.slice(0, 4)) {
      db.exec(m.sql);
      db.exec(`PRAGMA user_version = ${m.version}`);
    }
    insertAt(db, 's1', '2026-12-26T08:00:00.000Z', 0);
    db.prepare(SQL.insertMeal).run(
      ...mealInsertParams('m1', { loggedAt: NOW, mealType: 'lunch', tags: [], description: 'soup' }, NOW, 0),
    );
    const t = NOW.toISOString();
    db.prepare(SQL.insertFavourite).run('f1', 'Toast', 'breakfast', t, t, t);
    for (const m of pendingMigrations(4, MIGRATIONS)) {
      db.exec(m.sql);
      db.exec(`PRAGMA user_version = ${m.version}`);
    }
    const n = (table: string) => (db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
    expect([n('stool_log'), n('meal_log'), n('meal_favourite'), n('reflux_log')]).toEqual([1, 1, 1, 0]);
    expect(shape(db)).toEqual(shape(migratedDb()));
  });

  it('TC-FR03-01 severity must be a whole step from 0 to 5 (BVA: -1, 0, 5, 6); no tag twice', () => {
    const db = migratedDb();
    for (const bad of [-1, 6]) {
      const params = refluxInsertParams(`bad${bad}`, episode(), NOW, 0);
      params[3] = bad;
      expect(() => db.prepare(SQL.insertReflux).run(...params)).toThrow(/CHECK/);
    }
    addReflux(db, 'zero', episode({ severity: 0, tags: [] }));
    addReflux(db, 'five', episode({ severity: 5, tags: ['vomiting'] }));
    expect(() => db.prepare(SQL.insertRefluxTag).run('five', 'vomiting')).toThrow(/UNIQUE|PRIMARY/);
  });

  it('TC-FR03-01 an entry and its tags round-trip (tags in screen order)', () => {
    const db = migratedDb();
    addReflux(db, 'r1', episode({ tags: ['antacid', 'burning_chest', 'stressed'] }), 60);
    expect(read(db, SQL.getLiveReflux, 'r1')).toEqual({
      id: 'r1',
      loggedAt: '2026-12-26T21:00:00.000Z',
      offsetMin: 60,
      severity: 3,
      tags: ['burning_chest', 'stressed', 'antacid'],
      deleted: false,
    });
  });

  // Checks only that the SCHEMA supports the rule (the SQL is in the test).
  // No app code counts episodes yet: Insights' episode counter will get its
  // own test of this rule when it's built (stage review).
  it('TC-FR03-02 the schema lets 0 count as a logged day but not an episode (SQL in this test)', () => {
    const db = migratedDb();
    addReflux(db, 'none', episode({ severity: 0, tags: [] }));
    addReflux(db, 'ep', episode({ severity: 2 }));
    const days = db.prepare(`SELECT COUNT(DISTINCT ${LOCAL_DAY_SQL}) AS n FROM reflux_log WHERE deleted_at IS NULL`).get() as { n: number };
    const episodes = db.prepare('SELECT COUNT(*) AS n FROM reflux_log WHERE deleted_at IS NULL AND severity >= 1').get() as { n: number };
    expect([days.n, episodes.n]).toEqual([1, 1]);
  });

  it('TC-FR06-03 editing changes severity and tags, never the time; an undone entry is never updated', () => {
    const db = migratedDb();
    addReflux(db, 'r1');
    const changed = episode({ severity: 1, tags: ['burping'], loggedAt: new Date('2030-01-01') });
    expect(Number(db.prepare(SQL.updateReflux).run(...refluxUpdateParams('r1', changed, NOW)).changes)).toBe(1);
    expect(read(db, SQL.getLiveReflux, 'r1')).toMatchObject({ loggedAt: '2026-12-26T21:00:00.000Z', severity: 1 });
    db.prepare(SQL.softDeleteReflux).run(NOW.toISOString(), NOW.toISOString(), 'r1');
    expect(Number(db.prepare(SQL.updateReflux).run(...refluxUpdateParams('r1', episode({ severity: 5 }), NOW)).changes)).toBe(0);
    expect(read(db, SQL.getLiveReflux, 'r1')).toBeUndefined();
    expect(read(db, SQL.getReflux, 'r1')).toMatchObject({ severity: 1, deleted: true });
  });

  it("TC-FR12-01 today's heartburn logs: live, on the LOCAL day, newest first, 0 included", () => {
    const db = migratedDb();
    addReflux(db, 'evening', episode({ loggedAt: new Date('2026-12-26T21:00:00.000Z') }));
    addReflux(db, 'morning', episode({ loggedAt: new Date('2026-12-26T08:00:00.000Z'), severity: 0, tags: [] }));
    addReflux(db, 'yesterday', episode({ loggedAt: new Date('2026-12-25T20:00:00.000Z') }));
    addReflux(db, 'nz-late', episode({ loggedAt: new Date('2026-12-26T11:30:00.000Z') }), 780); // 00:30 on the 27th
    addReflux(db, 'gone', episode({ loggedAt: new Date('2026-12-26T12:00:00.000Z') }));
    db.prepare(SQL.softDeleteReflux).run(NOW.toISOString(), NOW.toISOString(), 'gone');
    const rows = db
      .prepare(SQL.listRefluxForDay)
      .all('2026-12-25T10:00:00.000Z', '2026-12-27T12:00:00.000Z', '2026-12-26') as RefluxRow[];
    expect(rows.map((r) => r.id)).toEqual(['evening', 'morning']);
  });

  it('an unknown tag from a newer app version is skipped, not shown', () => {
    expect(refluxFromRow({ id: 'x', logged_at: 't', utc_offset_min: 0, severity: 2, deleted_at: null, tags: 'burping,future_tag' }).tags).toEqual([
      'burping',
    ]);
  });
});

describe('water table (migration v6)', () => {
  it('TC-FR05-02 upgrading a v5 database keeps every stool, meal and heartburn log, and adds water_log', () => {
    const db = new DatabaseSync(':memory:');
    for (const m of MIGRATIONS.slice(0, 5)) {
      db.exec(m.sql);
      db.exec(`PRAGMA user_version = ${m.version}`);
    }
    insertAt(db, 's1', '2026-12-26T08:00:00.000Z', 0);
    db.prepare(SQL.insertMeal).run(
      ...mealInsertParams('m1', { loggedAt: NOW, mealType: 'lunch', tags: [], description: 'soup' }, NOW, 0),
    );
    db.prepare(SQL.insertReflux).run(...refluxInsertParams('r1', { loggedAt: NOW, severity: 0, tags: [] }, NOW, 0));
    for (const m of pendingMigrations(5, MIGRATIONS)) {
      db.exec(m.sql);
      db.exec(`PRAGMA user_version = ${m.version}`);
    }
    const n = (table: string) => (db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
    expect([n('stool_log'), n('meal_log'), n('reflux_log'), n('water_log')]).toEqual([1, 1, 1, 0]);
    expect(shape(db)).toEqual(shape(migratedDb()));
  });

  it('TC-FR05-02 a glass holds 1 to 2000 ml (BVA: 0, 1, 2000, 2001)', () => {
    const db = migratedDb();
    for (const bad of [0, 2001]) {
      expect(() => db.prepare(SQL.insertWater).run(...waterInsertParams(`bad${bad}`, bad, NOW, 0))).toThrow(/CHECK/);
    }
    for (const ok of [1, 2000]) db.prepare(SQL.insertWater).run(...waterInsertParams(`ok${ok}`, ok, NOW, 0));
    expect((db.prepare('SELECT COUNT(*) AS n FROM water_log').get() as { n: number }).n).toBe(2);
  });
});

describe('user_profile (migration v7)', () => {
  it('TC-FR26-01 upgrading a v6 database keeps every log, and adds an empty user_profile', () => {
    const db = new DatabaseSync(':memory:');
    for (const m of MIGRATIONS.slice(0, 6)) {
      db.exec(m.sql);
      db.exec(`PRAGMA user_version = ${m.version}`);
    }
    insertAt(db, 's1', '2026-12-26T08:00:00.000Z', 0);
    db.prepare(SQL.insertWater).run(...waterInsertParams('w1', 250, NOW, 0));
    for (const m of pendingMigrations(6, MIGRATIONS)) {
      db.exec(m.sql);
      db.exec(`PRAGMA user_version = ${m.version}`);
    }
    const n = (table: string) => (db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
    expect([n('stool_log'), n('water_log'), n('user_profile')]).toEqual([1, 1, 0]);
    expect(shape(db)).toEqual(shape(migratedDb()));
  });

  it('TC-FR26-01 holds one row only (id = 1)', () => {
    const db = migratedDb();
    expect(() => db.prepare("INSERT INTO user_profile (id, created_at, updated_at) VALUES (2, 'x', 'x')").run()).toThrow(/CHECK/);
  });
});

describe('user_profile water goal (migration v8)', () => {
  it('TC-FR05-12 upgrading a v7 database keeps the profile, and adds an empty goal (NULL = 2 L)', () => {
    const db = new DatabaseSync(':memory:');
    for (const m of MIGRATIONS.filter((x) => x.version <= 7)) {
      db.exec(m.sql);
      db.exec(`PRAGMA user_version = ${m.version}`);
    }
    db.prepare("INSERT INTO user_profile (id, intro_seen_at, created_at, updated_at) VALUES (1, 'seen', 'x', 'x')").run();
    db.exec(MIGRATIONS.find((x) => x.version === 8)!.sql);
    expect(db.prepare('SELECT intro_seen_at, water_goal_ml, water_goal_celebrated_on FROM user_profile').get()).toEqual({
      intro_seen_at: 'seen',
      water_goal_ml: null,
      water_goal_celebrated_on: null,
    });
  });

  it.each([999, 750, 1100, 4250, 0])('TC-FR05-12 refuses a goal of %i ml (only 1-4 L in 250 ml steps)', (ml) => {
    const db = migratedDb();
    expect(() =>
      db.prepare("INSERT INTO user_profile (id, water_goal_ml, created_at, updated_at) VALUES (1, ?, 'x', 'x')").run(ml),
    ).toThrow(/CHECK/);
  });

  it.each([1000, 1250, 2000, 4000])('TC-FR05-12 accepts a goal of %i ml', (ml) => {
    const db = migratedDb();
    expect(() =>
      db.prepare("INSERT INTO user_profile (id, water_goal_ml, created_at, updated_at) VALUES (1, ?, 'x', 'x')").run(ml),
    ).not.toThrow();
  });
});

