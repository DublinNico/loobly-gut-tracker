// The ONLY file that talks to SQLite (docs/architecture.md).
// Screens get the open database with `useSQLiteContext()` and pass it to
// these functions; they never write SQL themselves.
//
// Rules every query here follows:
// - Values go in through `?` placeholders, never glued into the SQL text.
//   That blocks SQL injection and handles quotes in notes safely.
// - Reads filter `deleted_at IS NULL`: undone entries are invisible.
// - Nothing is ever DELETEd: undo sets deleted_at (soft delete).
import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import { DB_KEY_PATTERN, getOrCreateDbKey } from '@/db/key';
import { MIGRATIONS } from '@/db/migrations';
import {
  SQL,
  stoolFromRow,
  stoolInsertParams,
  stoolUpdateParams,
  timelineFromRow,
  type SavedStool,
  type StoolRow,
  type TimelineRow,
  type TimelineStool,
  mealFromRow,
  mealInsertParams,
  mealUpdateParams,
  type MealRow,
  type SavedMeal,
} from '@/db/queries';
import { pendingMigrations } from '@/lib/migrate';
import type { NewMeal } from '@/lib/meal';
import type { NewStool } from '@/lib/stool';
import type { DayRange } from '@/lib/today';

/** The database file name on the phone. */
export const DB_NAME = 'loobly.db';

// ---------------------------------------------------------------------------
// Opening the database
// ---------------------------------------------------------------------------

/** True when this SQLite build is SQLCipher (it answers `PRAGMA cipher_version`). */
export async function isEncrypted(db: SQLiteDatabase): Promise<boolean> {
  const row = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version');
  return Boolean(row?.cipher_version);
}

/** The schema version stored in the database file (0 = brand new). */
export async function getSchemaVersion(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

/**
 * Runs once, before any screen, via <SQLiteProvider onInit={...}> in app/_layout.tsx.
 * The native splash stays up until this finishes.
 *
 * 1. Encryption: on a phone, get (or create) the key and send it as the very
 *    first statement. Then check the build really is SQLCipher. Expo Go and
 *    the browser aren't: fine in development (fake data), but a release
 *    build refuses to store health data unencrypted.
 * 2. Settings: WAL journal (safer, faster writes) and foreign keys on.
 * 3. Migrations: run each pending one in its own transaction, so a failure
 *    rolls back that whole step and the version number stays honest.
 */
export async function initDatabase(db: SQLiteDatabase): Promise<void> {
  // --- 1. Encryption -------------------------------------------------------
  // On a phone the key goes in as the VERY FIRST statement, before anything
  // else touches the database (SQLCipher's rule). On plain SQLite (Expo Go)
  // an unknown PRAGMA is simply ignored, so this is safe everywhere.
  if (Platform.OS !== 'web') {
    const key = await getOrCreateDbKey();
    // PRAGMA can't take `?` placeholders, so the key is checked first:
    // exactly 64 hex characters, nothing that could change the SQL.
    if (!DB_KEY_PATTERN.test(key)) throw new Error('Invalid database key.');
    // x'...' = a raw 256-bit key (SQLCipher skips its slow password step).
    await db.execAsync(`PRAGMA key = "x'${key}'"`);
  }
  // Only now ask whether this build really is SQLCipher.
  if (!(await isEncrypted(db))) {
    if (!__DEV__) {
      throw new Error('This build has no database encryption, so Loobly will not store health data.');
    }
    console.warn('Loobly database is NOT encrypted (Expo Go or browser). Use fake data only.');
  }

  // --- 2. Settings ---------------------------------------------------------
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  // --- 3. Migrations -------------------------------------------------------
  const current = await getSchemaVersion(db);
  for (const migration of pendingMigrations(current, MIGRATIONS)) {
    // Not withExclusiveTransactionAsync: that opens a second connection,
    // which wouldn't have the key. Nothing else runs during onInit anyway.
    await db.withTransactionAsync(async () => {
      await db.execAsync(migration.sql);
      // `version` is a whole number from our own list (checked in
      // pendingMigrations), so putting it in the SQL text is safe.
      await db.execAsync(`PRAGMA user_version = ${migration.version}`);
    });
  }
}

// ---------------------------------------------------------------------------
// Stool log queries
// ---------------------------------------------------------------------------

/** Saves a new stool entry and returns its id (needed for Undo). */
export async function insertStool(db: SQLiteDatabase, input: NewStool): Promise<string> {
  const id = Crypto.randomUUID();
  await db.runAsync(SQL.insertStool, stoolInsertParams(id, input, new Date()));
  return id;
}

/** Undo: hides the entry everywhere by setting deleted_at. The row is kept. */
export async function softDeleteStool(db: SQLiteDatabase, id: string): Promise<void> {
  const now = new Date().toISOString();
  await db.runAsync(SQL.softDeleteStool, [now, now, id]);
}

/** How many live (not undone) stool entries there are, including "nothing passed". */
export async function countLiveStools(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(SQL.countLiveStools);
  return row?.count ?? 0;
}

/** One LIVE entry by id, or null if there's no such id or it was undone (Saved screen). */
export async function getLiveStool(db: SQLiteDatabase, id: string): Promise<SavedStool | null> {
  const row = await db.getFirstAsync<StoolRow>(SQL.getLiveStool, [id]);
  return row ? stoolFromRow(row) : null;
}

/** One entry by id, live OR undone, or null if there's no such id (Undo pre-fill only). */
export async function getStool(db: SQLiteDatabase, id: string): Promise<SavedStool | null> {
  const row = await db.getFirstAsync<StoolRow>(SQL.getStool, [id]);
  return row ? stoolFromRow(row) : null;
}

/** Today's timeline: the live entries on one local day, newest first (Stage 4). */
export async function listStoolsForDay(db: SQLiteDatabase, range: DayRange): Promise<TimelineStool[]> {
  const rows = await db.getAllAsync<TimelineRow>(SQL.listStoolsForDay, [range.fromIso, range.toIso, range.day]);
  return rows.map(timelineFromRow);
}

/**
 * Edit: saves new choices for a LIVE entry (its time stays the same).
 * Returns false if nothing changed in the database because the entry was
 * undone or deleted meanwhile, so the screen can say so.
 */
export async function updateStool(db: SQLiteDatabase, id: string, input: NewStool): Promise<boolean> {
  const result = await db.runAsync(SQL.updateStool, stoolUpdateParams(id, input, new Date()));
  return result.changes > 0;
}

// ---------------------------------------------------------------------------
// Meal queries (Stage 5)
// ---------------------------------------------------------------------------

/** Saves a meal and its tags in ONE transaction (all or nothing); returns its id. */
export async function insertMeal(db: SQLiteDatabase, meal: NewMeal): Promise<string> {
  const id = Crypto.randomUUID();
  await db.withTransactionAsync(async () => {
    await db.runAsync(SQL.insertMeal, mealInsertParams(id, meal, new Date()));
    for (const tag of meal.tags) await db.runAsync(SQL.insertMealTag, [id, tag]);
  });
  return id;
}

/**
 * Edit: new choices for a LIVE meal (its time stays). Its tags are replaced,
 * all in one transaction. Returns false (and changes nothing) if the meal was
 * undone or deleted meanwhile.
 */
export async function updateMeal(db: SQLiteDatabase, id: string, meal: NewMeal): Promise<boolean> {
  let updated = false;
  await db.withTransactionAsync(async () => {
    const result = await db.runAsync(SQL.updateMeal, mealUpdateParams(id, meal, new Date()));
    if (result.changes === 0) return; // undone meanwhile: leave its tags alone
    await db.runAsync(SQL.deleteMealTags, [id]);
    for (const tag of meal.tags) await db.runAsync(SQL.insertMealTag, [id, tag]);
    updated = true;
  });
  return updated;
}

/** Undo / Delete: hides the meal everywhere by setting deleted_at. The row and its tags are kept. */
export async function softDeleteMeal(db: SQLiteDatabase, id: string): Promise<void> {
  const now = new Date().toISOString();
  await db.runAsync(SQL.softDeleteMeal, [now, now, id]);
}

/** One LIVE meal by id (the Saved screen and Edit). */
export async function getLiveMeal(db: SQLiteDatabase, id: string): Promise<SavedMeal | null> {
  const row = await db.getFirstAsync<MealRow>(SQL.getLiveMeal, [id]);
  return row ? mealFromRow(row) : null;
}

/** One meal by id, live OR undone (Undo pre-fill only; check `deleted`). */
export async function getMeal(db: SQLiteDatabase, id: string): Promise<SavedMeal | null> {
  const row = await db.getFirstAsync<MealRow>(SQL.getMeal, [id]);
  return row ? mealFromRow(row) : null;
}

/** Everything on Today's timeline: stools and meals, newest first. */
export type DayEntry = { kind: 'stool'; entry: TimelineStool } | { kind: 'meal'; entry: SavedMeal };

/** Today's timeline. `mealsFailed`: the stools loaded but the meals didn't. */
export type DayEntries = { entries: DayEntry[]; mealsFailed: boolean };

/**
 * Today's stools and meals together. Each list comes back newest first, so
 * one merge pass gives the combined order: O(s + m).
 * If reading stools fails, this throws. If only reading meals fails, the
 * stools still come back (with mealsFailed), so the GP card for a stool
 * marked Blood or Black never depends on the meal read (PR #46 review).
 */
export async function listDayEntries(db: SQLiteDatabase, range: DayRange): Promise<DayEntries> {
  const stools = await listStoolsForDay(db, range);
  let meals: SavedMeal[] = [];
  let mealsFailed = false;
  try {
    const mealRows = await db.getAllAsync<MealRow>(SQL.listMealsForDay, [range.fromIso, range.toIso, range.day]);
    meals = mealRows.map(mealFromRow);
  } catch {
    mealsFailed = true;
  }
  const out: DayEntry[] = [];
  let i = 0;
  let j = 0;
  while (i < stools.length || j < meals.length) {
    // ISO text sorts in time order, so >= compares times. Ties: stool first.
    if (j >= meals.length || (i < stools.length && stools[i].loggedAt >= meals[j].loggedAt)) {
      out.push({ kind: 'stool', entry: stools[i++] });
    } else {
      out.push({ kind: 'meal', entry: meals[j++] });
    }
  }
  return { entries: out, mealsFailed };
}
