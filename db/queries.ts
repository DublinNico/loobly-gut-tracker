// The SQL text of every query, plus the pure helpers that build their values.
//
// Why a separate file? db/db.ts imports phone-only modules (expo-sqlite,
// expo-crypto). This file imports nothing from Expo, so the Jest test
// db/__tests__/schema.test.ts can run these EXACT statements against a real
// SQLite in Node and prove they work. Only db/ files import this.
import { offsetMinutesAt } from '@/lib/localDay';
import type { BristolType, NewStool, StoolSymptoms } from '@/lib/stool';

/**
 * SQL for "the user's LOCAL day" of a row, as 'YYYY-MM-DD' (EN-05).
 * Same rule as localDay() in lib/localDay.ts: UTC time + saved offset; a
 * NULL offset (rows from before v2) counts as UTC. Use it in every query that
 * groups or compares by day, never date(logged_at) on its own.
 * The schema test checks it agrees with localDay() row by row.
 */
export const LOCAL_DAY_SQL = "date(logged_at, COALESCE(utc_offset_min, 0) || ' minutes')";

/**
 * The SQL text of each query, exported so the schema test can run them.
 */
export const SQL = {
  insertStool: `
    INSERT INTO stool_log (
      id, logged_at, passed, bristol_type,
      straining, pain, urgency, blood, mucus, black,
      note, created_at, updated_at, utc_offset_min
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  // `AND deleted_at IS NULL` means undoing twice doesn't move the time.
  softDeleteStool: `
    UPDATE stool_log SET deleted_at = ?, updated_at = ?
    WHERE id = ? AND deleted_at IS NULL`,
  countLiveStools: `SELECT COUNT(*) AS count FROM stool_log WHERE deleted_at IS NULL`,
  // One entry by id, live OR undone. Only Undo's pre-fill uses it (it has to
  // read an entry that was just undone); `deleted_at` comes back so the
  // caller can check it really was undone.
  getStool: `
    SELECT id, passed, bristol_type, straining, pain, urgency, blood, mucus, black, deleted_at
    FROM stool_log WHERE id = ?`,
  // One LIVE entry by id (undone entries are invisible, like every other read).
  // The Saved screen uses it, so it never shows or offers Undo for an entry
  // that's already undone.
  getLiveStool: `
    SELECT id, passed, bristol_type, straining, pain, urgency, blood, mucus, black, deleted_at
    FROM stool_log WHERE id = ? AND deleted_at IS NULL`,
  // The local day of the latest REAL poo, for "X days since your last logged
  // poo" (Insights). passed = 1 only: "Tried, nothing passed" isn't a bowel
  // movement. MAX of the local day (not of logged_at), so a trip across time
  // zones can't pick the wrong one. NULL when there are none.
  lastLoggedPooDay: `
    SELECT MAX(${LOCAL_DAY_SQL}) AS day
    FROM stool_log WHERE passed = 1 AND deleted_at IS NULL`,
  // Today's timeline (Stage 4): live entries on one LOCAL day, newest first.
  // The logged_at range lets SQLite use idx_stool_log_live; the LOCAL_DAY_SQL
  // check then keeps exactly that day (lib/today.ts explains the range).
  listStoolsForDay: `
    SELECT id, passed, bristol_type, straining, pain, urgency, blood, mucus, black, deleted_at,
           logged_at, utc_offset_min
    FROM stool_log
    WHERE deleted_at IS NULL AND logged_at >= ? AND logged_at < ? AND ${LOCAL_DAY_SQL} = ?
    ORDER BY logged_at DESC`,
  // Edit (FR-06 Scenario 2): change the choices of a LIVE entry. Its time
  // (logged_at) and offset stay as they were. An undone entry isn't changed.
  updateStool: `
    UPDATE stool_log SET
      passed = ?, bristol_type = ?, straining = ?, pain = ?, urgency = ?, blood = ?, mucus = ?, black = ?,
      updated_at = ?
    WHERE id = ? AND deleted_at IS NULL`,
} as const;

/** One row of SQL.getStool, exactly as SQLite returns it (0/1 for yes/no). */
export type StoolRow = {
  id: string;
  passed: number;
  bristol_type: number | null;
  straining: number;
  pain: number;
  urgency: number;
  blood: number;
  mucus: number;
  black: number;
  deleted_at: string | null;
};

/** One row of SQL.listStoolsForDay: a StoolRow plus its time. */
export type TimelineRow = StoolRow & { logged_at: string; utc_offset_min: number | null };

/** A saved stool entry in app terms (booleans, not 0/1). */
export type SavedStool = {
  id: string;
  passed: boolean;
  /** null for "Tried, nothing passed". */
  bristolType: BristolType | null;
  symptoms: StoolSymptoms;
  /** True once Undo has soft-deleted it. */
  deleted: boolean;
};

/** Turns a database row into app terms. Pure, so it's tested without a database. */
export function stoolFromRow(row: StoolRow): SavedStool {
  return {
    id: row.id,
    passed: row.passed === 1,
    // The schema's CHECK keeps bristol_type within 1-7, so this cast is safe.
    bristolType: (row.bristol_type as BristolType | null) ?? null,
    symptoms: {
      straining: row.straining === 1,
      pain: row.pain === 1,
      urgency: row.urgency === 1,
      blood: row.blood === 1,
      mucus: row.mucus === 1,
      black: row.black === 1,
    },
    deleted: row.deleted_at !== null,
  };
}

/** An entry on the Today timeline: a SavedStool plus when it happened. */
export type TimelineStool = SavedStool & { loggedAt: string; offsetMin: number | null };

/** Turns a timeline row into app terms. */
export function timelineFromRow(row: TimelineRow): TimelineStool {
  return { ...stoolFromRow(row), loggedAt: row.logged_at, offsetMin: row.utc_offset_min };
}

/** SQLite stores yes/no as 1/0. */
const bit = (value: boolean): 0 | 1 => (value ? 1 : 0);

/**
 * The values for SQL.insertStool, in the same order as its `?` marks.
 * Exported (pure, no database) so the schema test can use it too.
 * `utcOffsetMin` is the phone's offset AT `loggedAt` (not at `now`), so a
 * backdated entry from before a clocks-change gets that day's offset; tests
 * pass it in to try other time zones.
 */
export function stoolInsertParams(
  id: string,
  input: NewStool,
  now: Date,
  utcOffsetMin: number = offsetMinutesAt(input.loggedAt),
): (string | number | null)[] {
  const nowText = now.toISOString();
  const { symptoms } = input;
  return [
    id,
    input.loggedAt.toISOString(),
    bit(input.passed),
    input.passed ? input.bristolType : null,
    bit(symptoms.straining),
    bit(symptoms.pain),
    bit(symptoms.urgency),
    bit(symptoms.blood),
    bit(symptoms.mucus),
    bit(symptoms.black),
    input.note?.trim() || null, // blank note -> NULL
    nowText, // created_at
    nowText, // updated_at
    utcOffsetMin, // utc_offset_min (EN-05)
  ];
}

/**
 * The values for SQL.updateStool, in the same order as its `?` marks.
 * `input.loggedAt` and `input.note` are not used: editing changes the
 * choices, never when it happened.
 */
export function stoolUpdateParams(id: string, input: NewStool, now: Date): (string | number | null)[] {
  const { symptoms } = input;
  return [
    bit(input.passed),
    input.passed ? input.bristolType : null,
    bit(symptoms.straining),
    bit(symptoms.pain),
    bit(symptoms.urgency),
    bit(symptoms.blood),
    bit(symptoms.mucus),
    bit(symptoms.black),
    now.toISOString(), // updated_at
    id,
  ];
}
