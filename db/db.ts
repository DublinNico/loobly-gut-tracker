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
} from '@/db/queries';
import { pendingMigrations } from '@/lib/migrate';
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
