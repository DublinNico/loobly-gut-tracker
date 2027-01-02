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
  favouriteFromRow,
  type Favourite,
  type FavouriteRow,
  type MealTemplate,
  type RecentMeal,
  refluxFromRow,
  refluxInsertParams,
  refluxUpdateParams,
  type RefluxRow,
  type SavedReflux,
  waterInsertParams,
  checkInFromRow,
  checkInInsertParams,
  checkInUpdateParams,
  type CheckInRow,
  type SavedCheckIn,
} from '@/db/queries';
import type { NewCheckIn } from '@/lib/checkIn';
import { pendingMigrations } from '@/lib/migrate';
import type { MealTag, NewMeal } from '@/lib/meal';
import type { NewReflux } from '@/lib/reflux';
import type { NewStool } from '@/lib/stool';
import type { CheckInFact, MealFact, RefluxFact, StoolFact } from '@/lib/insights/facts';
import { LOG_KINDS, type DayMarks, type LogKind } from '@/lib/calendar';
import type { BristolType } from '@/lib/stool';
import { stoolDaysOf, type StoolDays } from '@/lib/stoolDays';
import { dayRange, dayRangeFor, type DayRange } from '@/lib/today';
import { DEFAULT_WATER_GOAL_ML, GLASS_ML } from '@/lib/water';
import type { LogCounts } from '@/lib/xp';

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

/**
 * Saves a meal and its tags in ONE transaction (all or nothing); returns its id.
 * With `saveAsFavourite` (and a description, which becomes the favourite's
 * name), the favourite is saved in the same transaction (Stage 5b).
 */
export async function insertMeal(
  db: SQLiteDatabase,
  meal: NewMeal,
  options: { saveAsFavourite?: boolean } = {},
): Promise<string> {
  const id = Crypto.randomUUID();
  const now = new Date();
  await db.withTransactionAsync(async () => {
    await db.runAsync(SQL.insertMeal, mealInsertParams(id, meal, now));
    for (const tag of meal.tags) await db.runAsync(SQL.insertMealTag, [id, tag]);
    if (options.saveAsFavourite && meal.description) await saveFavourite(db, meal, meal.description, now);
  });
  return id;
}

// ---------------------------------------------------------------------------
// Meal favourites (Stage 5b)
// ---------------------------------------------------------------------------

/**
 * How many favourites and recent meals Log meal shows. 3 each keeps the
 * normal form close enough on a 360x780 phone (stage review).
 */
export const FAVOURITES_SHOWN = 3;
export const RECENT_SHOWN = 3;

/**
 * Saves a favourite. Call it INSIDE a transaction. If a live favourite with
 * the same name (any case) AND meal type exists, it's updated instead (new
 * tags, moved to the top). "Toast · Breakfast" and "Toast · Snack" are two
 * separate favourites, so nothing is overwritten unseen. O(k) for k tags.
 */
async function saveFavourite(db: SQLiteDatabase, meal: NewMeal, name: string, now: Date): Promise<void> {
  const nowText = now.toISOString();
  const existing = await db.getFirstAsync<{ id: string }>(SQL.findLiveFavouriteByName, [name, meal.mealType]);
  let favId: string;
  if (existing) {
    favId = existing.id;
    await db.runAsync(SQL.updateFavourite, [meal.mealType, nowText, nowText, favId]);
    await db.runAsync(SQL.deleteFavouriteTags, [favId]);
  } else {
    favId = Crypto.randomUUID();
    await db.runAsync(SQL.insertFavourite, [favId, name, meal.mealType, nowText, nowText, nowText]);
  }
  for (const tag of meal.tags) await db.runAsync(SQL.insertFavouriteTag, [favId, tag]);
}

/** The favourites for Log meal: live ones, most recently used first. */
export async function listFavourites(db: SQLiteDatabase, limit = FAVOURITES_SHOWN): Promise<Favourite[]> {
  const rows = await db.getAllAsync<FavouriteRow>(SQL.listFavourites, [limit]);
  return rows.map(favouriteFromRow);
}

/**
 * One tap: logs a favourite as a new meal at `loggedAt`. Copies its type, tags
 * and name (as the description) into meal_log + meal_tag and moves it to the
 * top of the list, all in one transaction. Returns the new meal's id, or null
 * (and saves nothing) if the favourite was removed meanwhile.
 */
export async function logFavourite(db: SQLiteDatabase, favId: string, loggedAt: Date = new Date()): Promise<string | null> {
  let mealId: string | null = null;
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<FavouriteRow>(SQL.getLiveFavourite, [favId]);
    if (!row) return;
    mealId = await copyIntoNewMeal(db, favouriteFromRow(row), loggedAt);
    const now = new Date(); // "last used" is when it was tapped, also for a past day
    await db.runAsync(SQL.touchFavourite, [now.toISOString(), now.toISOString(), favId]);
  });
  return mealId;
}

/** Inside a transaction: a new meal at `loggedAt` with the template's type, tags and name. O(k). */
async function copyIntoNewMeal(db: SQLiteDatabase, t: MealTemplate, loggedAt: Date): Promise<string> {
  const id = Crypto.randomUUID();
  const meal: NewMeal = { loggedAt, mealType: t.mealType, tags: t.tags, description: t.name };
  await db.runAsync(SQL.insertMeal, mealInsertParams(id, meal, new Date()));
  for (const tag of t.tags) await db.runAsync(SQL.insertMealTag, [id, tag]);
  return id;
}

/** Past meals to log again: the newest of each different described meal, not already a favourite. */
export async function listRecentMeals(db: SQLiteDatabase, limit = RECENT_SHOWN): Promise<RecentMeal[]> {
  const rows = await db.getAllAsync<FavouriteRow>(SQL.listRecentMeals, [limit]);
  return rows.map(favouriteFromRow);
}

/**
 * One tap on a recent meal: logs it again at `loggedAt` (one transaction).
 * Returns the new meal's id, or null (saving nothing) if that meal was
 * undone or deleted meanwhile.
 */
export async function logMealAgain(db: SQLiteDatabase, mealId: string, loggedAt: Date = new Date()): Promise<string | null> {
  let newId: string | null = null;
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<MealRow>(SQL.getLiveMeal, [mealId]);
    if (!row) return;
    const past = mealFromRow(row);
    if (!past.description) return; // recent meals always have one; stay safe
    newId = await copyIntoNewMeal(db, { id: past.id, name: past.description, mealType: past.mealType, tags: past.tags }, loggedAt);
  });
  return newId;
}

/**
 * "Save as favourite" on a recent meal: makes a favourite from a past meal
 * (named by its description). Returns false if that meal is gone or has no
 * description. The same name again updates that favourite (see saveFavourite).
 */
export async function favouriteFromMeal(db: SQLiteDatabase, mealId: string): Promise<boolean> {
  let done = false;
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<MealRow>(SQL.getLiveMeal, [mealId]);
    if (!row) return;
    const past = mealFromRow(row);
    if (!past.description) return;
    const meal: NewMeal = { loggedAt: new Date(), mealType: past.mealType, tags: past.tags, description: past.description };
    await saveFavourite(db, meal, past.description.trim(), new Date());
    done = true;
  });
  return done;
}

/** Removes a favourite (soft delete). Meals already logged from it stay as they are. */
export async function removeFavourite(db: SQLiteDatabase, favId: string): Promise<void> {
  const now = new Date().toISOString();
  await db.runAsync(SQL.softDeleteFavourite, [now, now, favId]);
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

// ---------------------------------------------------------------------------
// Water (Stage 7)
// ---------------------------------------------------------------------------

/**
 * Saves one glass of water (250 ml unless `ml` says otherwise), logged now;
 * returns its id. One row per glass. O(1).
 */
export async function insertWater(db: SQLiteDatabase, ml: number = GLASS_ML, now: Date = new Date()): Promise<string> {
  const id = Crypto.randomUUID();
  await db.runAsync(SQL.insertWater, waterInsertParams(id, ml, now));
  return id;
}

// ---------------------------------------------------------------------------
// First-launch intro (Stage 2b, FR-26)
// ---------------------------------------------------------------------------

/** Has the first-launch intro been seen (or skipped)? */
export async function introSeen(db: SQLiteDatabase): Promise<boolean> {
  const row = await db.getFirstAsync<{ intro_seen_at: string | null }>(SQL.introSeen);
  return row?.intro_seen_at != null;
}

/** Remembers that the intro was seen, so it never plays again. Safe to call twice. */
export async function markIntroSeen(db: SQLiteDatabase, now: Date = new Date()): Promise<void> {
  const t = now.toISOString();
  await db.runAsync(SQL.markIntroSeen, [t, t, t]);
}

/** Development only (the component gallery): the intro plays again on the next launch. */
export async function resetIntroSeen(db: SQLiteDatabase): Promise<void> {
  await db.runAsync(SQL.resetIntroSeen, [new Date().toISOString()]);
}

// ---------------------------------------------------------------------------
// Water goal (#53, FR-05/FR-13)
// ---------------------------------------------------------------------------

/** The user's water goal (null = never set: use the default) and the day the popup last showed. */
export type WaterGoalProfile = { goalMl: number | null; celebratedOn: string | null };

export async function getWaterGoal(db: SQLiteDatabase): Promise<WaterGoalProfile> {
  const row = await db.getFirstAsync<{ water_goal_ml: number | null; water_goal_celebrated_on: string | null }>(
    SQL.waterGoal,
  );
  return { goalMl: row?.water_goal_ml ?? null, celebratedOn: row?.water_goal_celebrated_on ?? null };
}

/**
 * Saves the daily water goal (1-4 L in 250 ml steps; the database refuses
 * anything else). A different goal than before also forgets "already
 * celebrated today", so reaching the new goal can show the popup again.
 */
export async function setWaterGoal(db: SQLiteDatabase, goalMl: number, now: Date = new Date()): Promise<void> {
  const t = now.toISOString();
  await db.runAsync(SQL.setWaterGoal, [goalMl, t, t, DEFAULT_WATER_GOAL_ML]);
}

/** Remembers that the "goal reached" popup showed on this local day (YYYY-MM-DD). */
export async function markWaterGoalCelebrated(db: SQLiteDatabase, day: string, now: Date = new Date()): Promise<void> {
  const t = now.toISOString();
  await db.runAsync(SQL.markWaterGoalCelebrated, [day, t, t]);
}

/** Glasses taken off by − or "Remove all": their ids and how much water. */
export type RemovedWater = { ids: string[]; ml: number };

/**
 * − on Today: soft-deletes the newest live glass of that day, in one
 * transaction (find + hide). Returns what was removed, or null if there was
 * none. O(n), n = glasses that day.
 */
export async function removeLastWater(db: SQLiteDatabase, range: DayRange): Promise<RemovedWater | null> {
  return removeWater(db, range, 1);
}

/** "Remove all water today": soft-deletes every live glass of that day, in one transaction. O(n). */
export async function removeAllWater(db: SQLiteDatabase, range: DayRange): Promise<RemovedWater> {
  return (await removeWater(db, range, Infinity)) ?? { ids: [], ml: 0 };
}

/** Soft-deletes up to `limit` of the day's newest live glasses; null if there were none. */
async function removeWater(db: SQLiteDatabase, range: DayRange, limit: number): Promise<RemovedWater | null> {
  let removed: RemovedWater | null = null;
  await db.withTransactionAsync(async () => {
    const live = await db.getAllAsync<{ id: string; amount_ml: number }>(SQL.liveWaterForDay, [
      range.fromIso,
      range.toIso,
      range.day,
    ]);
    const picked = live.slice(0, limit);
    if (picked.length === 0) return;
    const now = new Date().toISOString();
    for (const g of picked) await db.runAsync(SQL.softDeleteWater, [now, now, g.id]);
    removed = { ids: picked.map((g) => g.id), ml: picked.reduce((sum, g) => sum + g.amount_ml, 0) };
  });
  return removed;
}

/** Millilitres of water on that local day: live glasses only, 0 if none. O(n), n = glasses that day. */
export async function waterTotalForDay(db: SQLiteDatabase, range: DayRange): Promise<number> {
  const row = await db.getFirstAsync<{ total: number }>(SQL.waterTotalForDay, [range.fromIso, range.toIso, range.day]);
  return row?.total ?? 0;
}

// ---------------------------------------------------------------------------
// Heartburn / reflux (Stage 6)
// ---------------------------------------------------------------------------

/** Saves a heartburn entry and its tags in ONE transaction (all or nothing); returns its id. */
export async function insertReflux(db: SQLiteDatabase, r: NewReflux): Promise<string> {
  const id = Crypto.randomUUID();
  const now = new Date();
  await db.withTransactionAsync(async () => {
    await db.runAsync(SQL.insertReflux, refluxInsertParams(id, r, now));
    // "No heartburn" (0) never has tags, whatever the caller passed.
    if (r.severity > 0) for (const tag of r.tags) await db.runAsync(SQL.insertRefluxTag, [id, tag]);
  });
  return id;
}

/**
 * Edit: a new severity and tags for a LIVE entry (its time stays), in one
 * transaction. Returns false (and changes nothing) if it was undone meanwhile.
 */
export async function updateReflux(db: SQLiteDatabase, id: string, r: NewReflux): Promise<boolean> {
  let updated = false;
  await db.withTransactionAsync(async () => {
    const result = await db.runAsync(SQL.updateReflux, refluxUpdateParams(id, r, new Date()));
    if (result.changes === 0) return; // undone meanwhile: leave its tags alone
    await db.runAsync(SQL.deleteRefluxTags, [id]);
    if (r.severity > 0) for (const tag of r.tags) await db.runAsync(SQL.insertRefluxTag, [id, tag]);
    updated = true;
  });
  return updated;
}

/** Undo / Delete: hides the entry everywhere by setting deleted_at. The row and its tags are kept. */
export async function softDeleteReflux(db: SQLiteDatabase, id: string): Promise<void> {
  const now = new Date().toISOString();
  await db.runAsync(SQL.softDeleteReflux, [now, now, id]);
}

/** One LIVE heartburn entry by id (the Saved screen and Edit). */
export async function getLiveReflux(db: SQLiteDatabase, id: string): Promise<SavedReflux | null> {
  const row = await db.getFirstAsync<RefluxRow>(SQL.getLiveReflux, [id]);
  return row ? refluxFromRow(row) : null;
}

/** One heartburn entry by id, live OR undone (Undo pre-fill only; check `deleted`). */
export async function getReflux(db: SQLiteDatabase, id: string): Promise<SavedReflux | null> {
  const row = await db.getFirstAsync<RefluxRow>(SQL.getReflux, [id]);
  return row ? refluxFromRow(row) : null;
}

// ---------------------------------------------------------------------------
// Daily mood check-in (Stage 7b)
// ---------------------------------------------------------------------------

/** That local day's live check-in, or null if there isn't one yet. */
export async function getCheckInForDay(db: SQLiteDatabase, range: DayRange): Promise<SavedCheckIn | null> {
  const row = await db.getFirstAsync<CheckInRow>(SQL.checkInForDay, [range.fromIso, range.toIso, range.day]);
  return row ? checkInFromRow(row) : null;
}

/**
 * Saves a check-in on the local day of `c.loggedAt`. One per day (FR-04
 * Scenario 2): if that day already has one, its answers are replaced (its
 * time stays) and `created` is false. Find + write run in one transaction,
 * and the unique index refuses a duplicate even if that ever went wrong.
 */
export async function saveCheckIn(db: SQLiteDatabase, c: NewCheckIn): Promise<{ id: string; created: boolean }> {
  let result = { id: Crypto.randomUUID() as string, created: true };
  const now = new Date();
  await db.withTransactionAsync(async () => {
    const existing = await getCheckInForDay(db, dayRange(c.loggedAt));
    if (existing) {
      await db.runAsync(SQL.updateCheckIn, checkInUpdateParams(existing.id, c, now));
      result = { id: existing.id, created: false };
    } else {
      await db.runAsync(SQL.insertCheckIn, checkInInsertParams(result.id, c, now));
    }
  });
  return result;
}

/** Edit: new answers for a LIVE check-in (its time stays). False if it was undone meanwhile. */
export async function updateCheckIn(db: SQLiteDatabase, id: string, c: NewCheckIn): Promise<boolean> {
  const result = await db.runAsync(SQL.updateCheckIn, checkInUpdateParams(id, c, new Date()));
  return result.changes > 0;
}

/** Undo / Delete: hides the check-in everywhere by setting deleted_at. The row is kept. */
export async function softDeleteCheckIn(db: SQLiteDatabase, id: string): Promise<void> {
  const now = new Date().toISOString();
  await db.runAsync(SQL.softDeleteCheckIn, [now, now, id]);
}

/** One LIVE check-in by id (the Saved screen and Edit). */
export async function getLiveCheckIn(db: SQLiteDatabase, id: string): Promise<SavedCheckIn | null> {
  const row = await db.getFirstAsync<CheckInRow>(SQL.getLiveCheckIn, [id]);
  return row ? checkInFromRow(row) : null;
}

/** One check-in by id, live OR undone (Undo pre-fill only; check `deleted`). */
export async function getCheckIn(db: SQLiteDatabase, id: string): Promise<SavedCheckIn | null> {
  const row = await db.getFirstAsync<CheckInRow>(SQL.getCheckIn, [id]);
  return row ? checkInFromRow(row) : null;
}

/** Everything on Today's timeline: stools, meals, heartburn logs and the check-in, newest first. */
export type DayEntry =
  | { kind: 'stool'; entry: TimelineStool }
  | { kind: 'meal'; entry: SavedMeal }
  | { kind: 'reflux'; entry: SavedReflux }
  | { kind: 'checkin'; entry: SavedCheckIn };

/**
 * Today's timeline. `mealsFailed` / `refluxFailed` / `checkInsFailed`: the stools loaded but
 * that list didn't (each is shown with its own Try again).
 */
export type DayEntries = {
  entries: DayEntry[];
  mealsFailed: boolean;
  refluxFailed: boolean;
  checkInsFailed: boolean;
};

/** Runs a read; on failure returns null instead of throwing, so the other lists still show. */
async function orNull<T>(read: () => Promise<T>): Promise<T | null> {
  try {
    return await read();
  } catch {
    return null;
  }
}

/**
 * Today's stools, meals, heartburn logs and check-in together, newest first.
 * If reading stools fails, this throws. If only one of the others fails,
 * the rest still come back (with a flag), so the GP card for a stool marked
 * Blood or Black never depends on the other reads (PR #46 review).
 * Order: by time, newest first; at the same time stool, meal,
 * heartburn, then check-in (a stable sort keeps that). O(n log n), n = entries today.
 */
export async function listDayEntries(db: SQLiteDatabase, range: DayRange): Promise<DayEntries> {
  const args = [range.fromIso, range.toIso, range.day];
  const stools = await listStoolsForDay(db, range);
  const meals = await orNull(async () => (await db.getAllAsync<MealRow>(SQL.listMealsForDay, args)).map(mealFromRow));
  const reflux = await orNull(async () =>
    (await db.getAllAsync<RefluxRow>(SQL.listRefluxForDay, args)).map(refluxFromRow),
  );
  const checkIns = await orNull(async () =>
    (await db.getAllAsync<CheckInRow>(SQL.checkInForDay, args)).map(checkInFromRow),
  );
  const entries: DayEntry[] = [
    ...stools.map((entry): DayEntry => ({ kind: 'stool', entry })),
    ...(meals ?? []).map((entry): DayEntry => ({ kind: 'meal', entry })),
    ...(reflux ?? []).map((entry): DayEntry => ({ kind: 'reflux', entry })),
    ...(checkIns ?? []).map((entry): DayEntry => ({ kind: 'checkin', entry })),
  ];
  // ISO text sorts in time order. Array.prototype.sort is stable, so ties keep
  // the kind order above.
  entries.sort((a, b) => (a.entry.loggedAt < b.entry.loggedAt ? 1 : a.entry.loggedAt > b.entry.loggedAt ? -1 : 0));
  return {
    entries,
    mealsFailed: meals === null,
    refluxFailed: reflux === null,
    checkInsFailed: checkIns === null,
  };
}

/**
 * Which kinds of live log each local day has, from `first` to `last` (both
 * included), for History's calendar. Days with nothing aren't in the map.
 * O(k) for k logs in that period.
 */
export async function getDayMarks(db: SQLiteDatabase, first: string, last: string): Promise<DayMarks> {
  const args = [dayRangeFor(first).fromIso, dayRangeFor(last).toIso, first, last];
  const rows = await db.getAllAsync<{ day: string; kind: LogKind }>(
    SQL.dayMarks,
    LOG_KINDS.flatMap(() => args), // the same four values for each kind's part
  );
  const marks = new Map<string, Set<LogKind>>();
  for (const { day, kind } of rows) {
    const kinds = marks.get(day);
    if (kinds) kinds.add(kind);
    else marks.set(day, new Set([kind]));
  }
  return marks;
}

/**
 * What each local day's stools were like, from `first` to `last` (both
 * included), for History's colours. Days with no stool log aren't in the map.
 * O(k) for k stool logs in that period.
 */
export async function getStoolDays(db: SQLiteDatabase, first: string, last: string): Promise<StoolDays> {
  const args = [dayRangeFor(first).fromIso, dayRangeFor(last).toIso, first, last];
  return stoolDaysOf(await db.getAllAsync<{ day: string; type: BristolType | null }>(SQL.dayStools, args));
}

// ---------------------------------------------------------------------------
// Insights (Stages 11 and 11b, FR-15, FR-16)
// ---------------------------------------------------------------------------

type FactRow = { id: string; logged_at: string; utc_offset_min: number | null; deleted_at: string | null };

/** Every live row of one of the facts queries from local day `first` to `last` (both included), in no set order. O(k) for k rows. */
function factRows<Row>(db: SQLiteDatabase, sql: string, first: string, last: string): Promise<(FactRow & Row)[]> {
  return db.getAllAsync<FactRow & Row>(sql, [dayRangeFor(first).fromIso, dayRangeFor(last).toIso, first, last]);
}
/** What every fact has (lib/insights/facts.ts). */
const factOf = (r: FactRow) => ({ id: r.id, at: r.logged_at, offsetMin: r.utc_offset_min, deletedAt: r.deleted_at });

export async function getStoolFacts(db: SQLiteDatabase, first: string, last: string): Promise<StoolFact[]> {
  const rows = await factRows<{ passed: number; bristol_type: number | null }>(db, SQL.stoolFacts, first, last);
  return rows.map((r) => ({ ...factOf(r), passed: r.passed === 1, bristolType: r.bristol_type }));
}

export async function getMealFacts(db: SQLiteDatabase, first: string, last: string): Promise<MealFact[]> {
  const rows = await factRows<{ tags: string | null }>(db, SQL.mealFacts, first, last);
  return rows.map((r) => ({ ...factOf(r), tags: r.tags?.split(',') ?? [] }));
}

/** Live meals with `tag` from local day `first` to `last`, newest first. O(k log k) for k meals. */
export async function getMealsWithTag(db: SQLiteDatabase, tag: MealTag, first: string, last: string): Promise<SavedMeal[]> {
  const args = [dayRangeFor(first).fromIso, dayRangeFor(last).toIso, first, last, tag];
  return (await db.getAllAsync<MealRow>(SQL.mealsWithTag, args)).map(mealFromRow);
}

export async function getRefluxFacts(db: SQLiteDatabase, first: string, last: string): Promise<RefluxFact[]> {
  const rows = await factRows<{ severity: RefluxFact['severity'] }>(db, SQL.refluxFacts, first, last);
  return rows.map((r) => ({ ...factOf(r), severity: r.severity }));
}

export async function getCheckInFacts(db: SQLiteDatabase, first: string, last: string): Promise<CheckInFact[]> {
  const rows = await factRows<{ sleep_hours: number | null }>(db, SQL.checkInFacts, first, last);
  return rows.map((r) => ({ ...factOf(r), sleepHours: r.sleep_hours }));
}

// ---------------------------------------------------------------------------
// Streak and XP (Stage 8, FR-13)
// ---------------------------------------------------------------------------

/**
 * What the streak and XP are worked out from: the local days with a live log
 * (newest first, no repeats) and how many live logs there are of each kind.
 * With `exceptId` that one entry is left out, as if it had never been logged
 * (badges, FR-21: what did the entry just saved earn?). O(n) for n logs.
 */
export async function getProgress(db: SQLiteDatabase, exceptId = ''): Promise<{ days: string[]; counts: LogCounts }> {
  const rows = await db.getAllAsync<{ day: string }>(SQL.loggedDays, [exceptId]);
  const counts = await db.getFirstAsync<LogCounts>(SQL.logCounts, [exceptId]);
  if (!counts) throw new Error('The log counts could not be read.'); // this query always gives one row
  return { days: rows.map((r) => r.day), counts };
}
