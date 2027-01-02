// The SQL text of every query, plus the pure helpers that build their values.
//
// Why a separate file? db/db.ts imports phone-only modules (expo-sqlite,
// expo-crypto). This file imports nothing from Expo, so the Jest test
// db/__tests__/schema.test.ts can run these EXACT statements against a real
// SQLite in Node and prove they work. Only db/ files import this.
import { isMovement, isOneToFive, type CheckInForm, type Mood, type NewCheckIn } from '@/lib/checkIn';
import { offsetMinutesAt } from '@/lib/localDay';
import { isMealTag, sortTags as sortTagsByScreen, type MealTag, type MealType, type NewMeal } from '@/lib/meal';
import { isRefluxTag, isSeverity, sortRefluxTags, type NewReflux, type RefluxTag, type Severity } from '@/lib/reflux';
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
  // Streak (Stage 8): every local day with at least one live log of any kind,
  // newest first. UNION (not UNION ALL) drops repeated days.
  // ?1 (used five times, given once) is an entry to leave out: badges ask what
  // the numbers would be without the entry just saved. No id is empty, so '' leaves
  // nothing out. logCounts below takes the same.
  loggedDays: `
    SELECT ${LOCAL_DAY_SQL} AS day FROM stool_log WHERE deleted_at IS NULL AND id <> ?1
    UNION SELECT ${LOCAL_DAY_SQL} FROM meal_log WHERE deleted_at IS NULL AND id <> ?1
    UNION SELECT ${LOCAL_DAY_SQL} FROM reflux_log WHERE deleted_at IS NULL AND id <> ?1
    UNION SELECT ${LOCAL_DAY_SQL} FROM check_in_log WHERE deleted_at IS NULL AND id <> ?1
    UNION SELECT ${LOCAL_DAY_SQL} FROM water_log WHERE deleted_at IS NULL AND id <> ?1
    ORDER BY day DESC`,
  // History's dots (Stage 9a): which kinds of live log each local day has,
  // from one day to another. Each part takes the same four values: a UTC range
  // that surely contains those days (so the logged_at index is used), then the
  // first and last local day.
  dayMarks: (
    [
      ['stool', 'stool_log'],
      ['meal', 'meal_log'],
      ['reflux', 'reflux_log'],
      ['checkin', 'check_in_log'],
      ['water', 'water_log'],
    ] as const
  )
    .map(
      ([kind, table]) => `
    SELECT DISTINCT ${LOCAL_DAY_SQL} AS day, '${kind}' AS kind FROM ${table}
    WHERE deleted_at IS NULL AND logged_at >= ? AND logged_at < ? AND ${LOCAL_DAY_SQL} BETWEEN ? AND ?`,
    )
    .join(' UNION ALL '),
  // History's colours (redesign v2): each local day's stool types, once each, from
  // one day to another. NULL = "nothing passed". The same four values as dayMarks.
  dayStools: `
    SELECT DISTINCT ${LOCAL_DAY_SQL} AS day, CASE WHEN passed = 1 THEN bristol_type END AS type FROM stool_log
    WHERE deleted_at IS NULL AND logged_at >= ? AND logged_at < ? AND ${LOCAL_DAY_SQL} BETWEEN ? AND ?`,
  // The Insights chart (Stage 11): every live stool from one local day to another.
  // Not DISTINCT like dayStools: an average needs each one. The same four values.
  stoolFacts: `
    SELECT id, logged_at, utc_offset_min, deleted_at, passed, bristol_type FROM stool_log
    WHERE deleted_at IS NULL AND logged_at >= ? AND logged_at < ? AND ${LOCAL_DAY_SQL} BETWEEN ? AND ?`,
  // The rest of Insights (Stage 11b): the same four values, for the two numbers
  // under the chart and Gus's pattern.
  mealFacts: `
    SELECT m.id, m.logged_at, m.utc_offset_min, m.deleted_at,
           (SELECT group_concat(tag) FROM meal_tag WHERE meal_id = m.id) AS tags
    FROM meal_log m
    WHERE m.deleted_at IS NULL AND m.logged_at >= ? AND m.logged_at < ? AND ${LOCAL_DAY_SQL} BETWEEN ? AND ?`,
  // "See those meals": whole meals with one tag, newest first.
  mealsWithTag: `
    SELECT m.id, m.logged_at, m.utc_offset_min, m.meal_type, m.description, m.deleted_at,
           (SELECT group_concat(tag) FROM meal_tag WHERE meal_id = m.id) AS tags
    FROM meal_log m
    WHERE m.deleted_at IS NULL AND m.logged_at >= ? AND m.logged_at < ? AND ${LOCAL_DAY_SQL} BETWEEN ? AND ?
      AND EXISTS (SELECT 1 FROM meal_tag WHERE meal_id = m.id AND tag = ?)
    ORDER BY m.logged_at DESC`,
  refluxFacts: `
    SELECT id, logged_at, utc_offset_min, deleted_at, severity FROM reflux_log
    WHERE deleted_at IS NULL AND logged_at >= ? AND logged_at < ? AND ${LOCAL_DAY_SQL} BETWEEN ? AND ?`,
  checkInFacts: `
    SELECT id, logged_at, utc_offset_min, deleted_at, sleep_hours FROM check_in_log
    WHERE deleted_at IS NULL AND logged_at >= ? AND logged_at < ? AND ${LOCAL_DAY_SQL} BETWEEN ? AND ?`,
  // XP (Stage 8): live logs of each kind, ever. Water counts local DAYS, not glasses.
  logCounts: `
    SELECT
      (SELECT COUNT(*) FROM stool_log WHERE deleted_at IS NULL AND id <> ?1) AS stools,
      (SELECT COUNT(*) FROM meal_log WHERE deleted_at IS NULL AND id <> ?1) AS meals,
      (SELECT COUNT(*) FROM reflux_log WHERE deleted_at IS NULL AND id <> ?1) AS heartburn,
      (SELECT COUNT(*) FROM check_in_log WHERE deleted_at IS NULL AND id <> ?1) AS checkIns,
      (SELECT COUNT(DISTINCT ${LOCAL_DAY_SQL}) FROM water_log WHERE deleted_at IS NULL AND id <> ?1) AS waterDays`,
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

  // ---- Meals (Stage 5) ----
  insertMeal: `
    INSERT INTO meal_log (id, logged_at, utc_offset_min, meal_type, description, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)`,
  insertMealTag: `INSERT INTO meal_tag (meal_id, tag) VALUES (?, ?)`,
  // Edit replaces a meal's tags: these rows are a list attached to the meal,
  // not log entries, so removing them doesn't break the soft-delete rule
  // (the meal row itself is never deleted).
  deleteMealTags: `DELETE FROM meal_tag WHERE meal_id = ?`,
  softDeleteMeal: `
    UPDATE meal_log SET deleted_at = ?, updated_at = ?
    WHERE id = ? AND deleted_at IS NULL`,
  updateMeal: `
    UPDATE meal_log SET meal_type = ?, description = ?, updated_at = ?
    WHERE id = ? AND deleted_at IS NULL`,
  // One meal by id, live OR undone (Undo pre-fill only), with its tags as
  // one comma-separated text (tag keys never contain commas).
  getMeal: `
    SELECT m.id, m.logged_at, m.utc_offset_min, m.meal_type, m.description, m.deleted_at,
           (SELECT group_concat(tag) FROM meal_tag WHERE meal_id = m.id) AS tags
    FROM meal_log m WHERE m.id = ?`,
  getLiveMeal: `
    SELECT m.id, m.logged_at, m.utc_offset_min, m.meal_type, m.description, m.deleted_at,
           (SELECT group_concat(tag) FROM meal_tag WHERE meal_id = m.id) AS tags
    FROM meal_log m WHERE m.id = ? AND m.deleted_at IS NULL`,
  // Today's meals, like listStoolsForDay.
  listMealsForDay: `
    SELECT m.id, m.logged_at, m.utc_offset_min, m.meal_type, m.description, m.deleted_at,
           (SELECT group_concat(tag) FROM meal_tag WHERE meal_id = m.id) AS tags
    FROM meal_log m
    WHERE m.deleted_at IS NULL AND m.logged_at >= ? AND m.logged_at < ?
      AND ${LOCAL_DAY_SQL} = ?
    ORDER BY m.logged_at DESC`,

  // ---- Meal favourites (Stage 5b) ----
  insertFavourite: `
    INSERT INTO meal_favourite (id, name, meal_type, created_at, updated_at, last_used_at)
    VALUES (?, ?, ?, ?, ?, ?)`,
  insertFavouriteTag: `INSERT INTO meal_favourite_tag (favourite_id, tag) VALUES (?, ?)`,
  // Saving a favourite whose name (any case) AND type already exist updates
  // that one, so the list never fills up with copies ("Porridge", "porridge").
  findLiveFavouriteByName: `
    SELECT id FROM meal_favourite WHERE deleted_at IS NULL AND lower(name) = lower(?) AND meal_type = ?`,
  updateFavourite: `
    UPDATE meal_favourite SET meal_type = ?, updated_at = ?, last_used_at = ?
    WHERE id = ? AND deleted_at IS NULL`,
  // A favourite's tags are a list attached to it (like meal_tag on edit).
  deleteFavouriteTags: `DELETE FROM meal_favourite_tag WHERE favourite_id = ?`,
  // Most recently used first; the screen shows at most `limit` (?).
  listFavourites: `
    SELECT f.id, f.name, f.meal_type,
           (SELECT group_concat(tag) FROM meal_favourite_tag WHERE favourite_id = f.id) AS tags
    FROM meal_favourite f
    WHERE f.deleted_at IS NULL
    ORDER BY f.last_used_at DESC, f.created_at DESC
    LIMIT ?`,
  getLiveFavourite: `
    SELECT f.id, f.name, f.meal_type,
           (SELECT group_concat(tag) FROM meal_favourite_tag WHERE favourite_id = f.id) AS tags
    FROM meal_favourite f
    WHERE f.id = ? AND f.deleted_at IS NULL`,
  touchFavourite: `
    UPDATE meal_favourite SET last_used_at = ?, updated_at = ? WHERE id = ?`,
  softDeleteFavourite: `
    UPDATE meal_favourite SET deleted_at = ?, updated_at = ?
    WHERE id = ? AND deleted_at IS NULL`,

  // Recent meals (Stage 5b): the newest of each DIFFERENT live meal with a
  // description (same description, any case; same type; same tags = the same
  // meal), leaving out any already a favourite (same name and type), newest
  // first, at most ?.
  // Tags are sorted inside the key so 'dairy,spicy' and 'spicy,dairy' match.
  listRecentMeals: `
    WITH live AS (
      SELECT m.id, m.logged_at, m.meal_type, trim(m.description) AS name,
             (SELECT group_concat(tag) FROM (SELECT tag FROM meal_tag WHERE meal_id = m.id ORDER BY tag)) AS tags
      FROM meal_log m
      WHERE m.deleted_at IS NULL AND m.description IS NOT NULL AND trim(m.description) <> ''
    ),
    ranked AS (
      SELECT live.*,
             ROW_NUMBER() OVER (
               PARTITION BY lower(name), meal_type, COALESCE(tags, '')
               ORDER BY logged_at DESC
             ) AS rn
      FROM live
    )
    SELECT id, name, meal_type, tags FROM ranked r
    WHERE rn = 1
      AND NOT EXISTS (
        SELECT 1 FROM meal_favourite f
        WHERE f.deleted_at IS NULL AND lower(f.name) = lower(r.name) AND f.meal_type = r.meal_type
      )
    ORDER BY logged_at DESC
    LIMIT ?`,

  // ---- Heartburn / reflux (Stage 6) ----
  insertReflux: `
    INSERT INTO reflux_log (id, logged_at, utc_offset_min, severity, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)`,
  insertRefluxTag: `INSERT INTO reflux_tag (reflux_id, tag) VALUES (?, ?)`,
  // Edit replaces the tags (a list attached to the entry, like meal_tag).
  deleteRefluxTags: `DELETE FROM reflux_tag WHERE reflux_id = ?`,
  softDeleteReflux: `
    UPDATE reflux_log SET deleted_at = ?, updated_at = ?
    WHERE id = ? AND deleted_at IS NULL`,
  // Edit: the severity changes, never the time. An undone entry isn't changed.
  updateReflux: `
    UPDATE reflux_log SET severity = ?, updated_at = ?
    WHERE id = ? AND deleted_at IS NULL`,
  // Live OR undone (Undo pre-fill only), tags as one comma-separated text.
  getReflux: `
    SELECT r.id, r.logged_at, r.utc_offset_min, r.severity, r.deleted_at,
           (SELECT group_concat(tag) FROM reflux_tag WHERE reflux_id = r.id) AS tags
    FROM reflux_log r WHERE r.id = ?`,
  getLiveReflux: `
    SELECT r.id, r.logged_at, r.utc_offset_min, r.severity, r.deleted_at,
           (SELECT group_concat(tag) FROM reflux_tag WHERE reflux_id = r.id) AS tags
    FROM reflux_log r WHERE r.id = ? AND r.deleted_at IS NULL`,
  // Today's heartburn logs (severity 0 included), like listMealsForDay.
  listRefluxForDay: `
    SELECT r.id, r.logged_at, r.utc_offset_min, r.severity, r.deleted_at,
           (SELECT group_concat(tag) FROM reflux_tag WHERE reflux_id = r.id) AS tags
    FROM reflux_log r
    WHERE r.deleted_at IS NULL AND r.logged_at >= ? AND r.logged_at < ?
      AND ${LOCAL_DAY_SQL} = ?
    ORDER BY r.logged_at DESC`,

  // ---- Daily mood check-in (Stage 7b) ----
  insertCheckIn: `
    INSERT INTO check_in_log (id, logged_at, utc_offset_min, mood, stress, sleep_hours, movement, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  // The answers change, never the time. An undone check-in isn't changed.
  updateCheckIn: `
    UPDATE check_in_log SET mood = ?, stress = ?, sleep_hours = ?, movement = ?, updated_at = ?
    WHERE id = ? AND deleted_at IS NULL`,
  softDeleteCheckIn: `
    UPDATE check_in_log SET deleted_at = ?, updated_at = ?
    WHERE id = ? AND deleted_at IS NULL`,
  // Live OR undone (Undo pre-fill only).
  getCheckIn: `
    SELECT id, logged_at, utc_offset_min, mood, stress, sleep_hours, movement, deleted_at
    FROM check_in_log WHERE id = ?`,
  getLiveCheckIn: `
    SELECT id, logged_at, utc_offset_min, mood, stress, sleep_hours, movement, deleted_at
    FROM check_in_log WHERE id = ? AND deleted_at IS NULL`,
  // One local day's live check-in (at most one: the unique index).
  checkInForDay: `
    SELECT id, logged_at, utc_offset_min, mood, stress, sleep_hours, movement, deleted_at
    FROM check_in_log
    WHERE deleted_at IS NULL AND logged_at >= ? AND logged_at < ?
      AND ${LOCAL_DAY_SQL} = ?`,

  // ---- Water (Stage 7) ----
  insertWater: `
    INSERT INTO water_log (id, logged_at, utc_offset_min, amount_ml, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)`,
  // Hides that one glass (soft delete). An already-hidden glass isn't touched.
  softDeleteWater: `
    UPDATE water_log SET deleted_at = ?, updated_at = ?
    WHERE id = ? AND deleted_at IS NULL`,
  // Today's live glasses, newest first (− removes the first; "Remove all" all).
  liveWaterForDay: `
    SELECT id, amount_ml
    FROM water_log
    WHERE deleted_at IS NULL AND logged_at >= ? AND logged_at < ?
      AND ${LOCAL_DAY_SQL} = ?
    ORDER BY logged_at DESC, rowid DESC`,
  // First-launch intro (FR-26): seen yet? No row = never.
  introSeen: `SELECT intro_seen_at FROM user_profile WHERE id = 1`,
  // Mark it seen (creates the one row the first time; keeps the first time).
  markIntroSeen: `
    INSERT INTO user_profile (id, intro_seen_at, created_at, updated_at) VALUES (1, ?, ?, ?)
    ON CONFLICT (id) DO UPDATE SET
      intro_seen_at = COALESCE(user_profile.intro_seen_at, excluded.intro_seen_at),
      updated_at = excluded.updated_at`,
  // Water goal (#53): the user's goal and the day the popup last showed.
  waterGoal: `SELECT water_goal_ml, water_goal_celebrated_on FROM user_profile WHERE id = 1`,
  // Creates the one row the first time (like markIntroSeen). A DIFFERENT goal
  // also forgets "already celebrated today", so reaching the new goal can
  // celebrate again; saving the same goal keeps it. Never set (NULL) counts
  // as the default (the 4th parameter), so saving 2 L then is "the same".
  setWaterGoal: `
    INSERT INTO user_profile (id, water_goal_ml, created_at, updated_at) VALUES (1, ?, ?, ?)
    ON CONFLICT (id) DO UPDATE SET
      water_goal_celebrated_on = CASE WHEN COALESCE(user_profile.water_goal_ml, ?) = excluded.water_goal_ml
        THEN user_profile.water_goal_celebrated_on ELSE NULL END,
      water_goal_ml = excluded.water_goal_ml,
      updated_at = excluded.updated_at`,
  markWaterGoalCelebrated: `
    INSERT INTO user_profile (id, water_goal_celebrated_on, created_at, updated_at) VALUES (1, ?, ?, ?)
    ON CONFLICT (id) DO UPDATE SET
      water_goal_celebrated_on = excluded.water_goal_celebrated_on, updated_at = excluded.updated_at`,
  // Development only (gallery): show the intro again on the next launch.
  resetIntroSeen: `UPDATE user_profile SET intro_seen_at = NULL, updated_at = ? WHERE id = 1`,
  // The day's total in ml (0 when nothing was logged): live glasses only.
  waterTotalForDay: `
    SELECT COALESCE(SUM(amount_ml), 0) AS total
    FROM water_log
    WHERE deleted_at IS NULL AND logged_at >= ? AND logged_at < ?
      AND ${LOCAL_DAY_SQL} = ?`,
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

// ---------------------------------------------------------------------------
// Meals (Stage 5)
// ---------------------------------------------------------------------------

/** One meal row, as SQLite returns it (tags as 'dairy,spicy' or NULL). */
export type MealRow = {
  id: string;
  logged_at: string;
  utc_offset_min: number | null;
  meal_type: string;
  description: string | null;
  deleted_at: string | null;
  tags: string | null;
};

/** A saved meal in app terms. */
export type SavedMeal = {
  id: string;
  loggedAt: string;
  offsetMin: number | null;
  mealType: MealType;
  description: string | null;
  /** In screen order; unknown tag text (from a newer app version) is skipped. */
  tags: MealTag[];
  deleted: boolean;
};

/** Turns a meal row into app terms. Pure, so it's tested without a database. */
export function mealFromRow(row: MealRow): SavedMeal {
  const tags = (row.tags ? row.tags.split(',') : []).filter(isMealTag);
  return {
    id: row.id,
    loggedAt: row.logged_at,
    offsetMin: row.utc_offset_min,
    // The schema's CHECK keeps meal_type to the four values, so this cast is safe.
    mealType: row.meal_type as MealType,
    description: row.description,
    tags: sortTagsByScreen(tags),
    deleted: row.deleted_at !== null,
  };
}

/** Values for SQL.insertMeal. The offset is the phone's AT loggedAt (see stoolInsertParams). */
export function mealInsertParams(
  id: string,
  meal: NewMeal,
  now: Date,
  utcOffsetMin: number = offsetMinutesAt(meal.loggedAt),
): (string | number | null)[] {
  const nowText = now.toISOString();
  return [id, meal.loggedAt.toISOString(), utcOffsetMin, meal.mealType, meal.description, nowText, nowText];
}

/** Values for SQL.updateMeal: the choices change, never the time. */
export function mealUpdateParams(id: string, meal: NewMeal, now: Date): (string | number | null)[] {
  return [meal.mealType, meal.description, now.toISOString(), id];
}

// ---------------------------------------------------------------------------
// Meal favourites (Stage 5b)
// ---------------------------------------------------------------------------

/** One favourite row, as SQLite returns it (tags as 'dairy,spicy' or NULL). */
export type FavouriteRow = { id: string; name: string; meal_type: string; tags: string | null };

/**
 * A meal you can log again in one tap: a favourite (id = favourite id) or a
 * recent meal (id = that meal's id). Logging copies these values into a new meal.
 */
export type MealTemplate = { id: string; name: string; mealType: MealType; tags: MealTag[] };
export type Favourite = MealTemplate;
export type RecentMeal = MealTemplate;

/** Turns a favourite or recent-meal row into app terms (unknown tags skipped, screen order). */
export function favouriteFromRow(row: FavouriteRow): MealTemplate {
  const tags = (row.tags ? row.tags.split(',') : []).filter(isMealTag);
  // The schema's CHECK keeps meal_type to the four values, so this cast is safe.
  return { id: row.id, name: row.name, mealType: row.meal_type as MealType, tags: sortTagsByScreen(tags) };
}

// ---------------------------------------------------------------------------
// Heartburn / reflux (Stage 6)
// ---------------------------------------------------------------------------

/** One heartburn row, as SQLite returns it (tags as 'burping,nausea' or NULL). */
export type RefluxRow = {
  id: string;
  logged_at: string;
  utc_offset_min: number | null;
  severity: number;
  deleted_at: string | null;
  tags: string | null;
};

/** A saved heartburn entry in app terms. severity 0 = "No heartburn". */
export type SavedReflux = {
  id: string;
  loggedAt: string;
  offsetMin: number | null;
  severity: Severity;
  /** In screen order; unknown tag text (from a newer app version) is skipped. */
  tags: RefluxTag[];
  deleted: boolean;
};

/** Turns a heartburn row into app terms. Pure, so it's tested without a database. */
export function refluxFromRow(row: RefluxRow): SavedReflux {
  const tags = (row.tags ? row.tags.split(',') : []).filter(isRefluxTag);
  return {
    id: row.id,
    loggedAt: row.logged_at,
    offsetMin: row.utc_offset_min,
    // The schema's CHECK keeps severity to 0-5; the guard keeps the type honest.
    severity: isSeverity(row.severity) ? row.severity : 0,
    tags: sortRefluxTags(tags),
    deleted: row.deleted_at !== null,
  };
}

/** Values for SQL.insertReflux. The offset is the phone's AT loggedAt (see stoolInsertParams). */
export function refluxInsertParams(
  id: string,
  r: NewReflux,
  now: Date,
  utcOffsetMin: number = offsetMinutesAt(r.loggedAt),
): (string | number | null)[] {
  const nowText = now.toISOString();
  return [id, r.loggedAt.toISOString(), utcOffsetMin, r.severity, nowText, nowText];
}

/**
 * Values for SQL.insertWater: one glass of `ml`, logged at `loggedAt`.
 * The offset is the phone's AT loggedAt (see stoolInsertParams).
 */
export function waterInsertParams(
  id: string,
  ml: number,
  loggedAt: Date,
  utcOffsetMin: number = offsetMinutesAt(loggedAt),
): (string | number | null)[] {
  const t = loggedAt.toISOString();
  return [id, t, utcOffsetMin, ml, t, t];
}

/** Values for SQL.updateReflux: the severity changes, never the time. */
export function refluxUpdateParams(id: string, r: NewReflux, now: Date): (string | number | null)[] {
  return [r.severity, now.toISOString(), id];
}

/** One check-in row, as SQLite returns it (NULL = not answered). */
export type CheckInRow = {
  id: string;
  logged_at: string;
  utc_offset_min: number | null;
  mood: number;
  stress: number | null;
  sleep_hours: number | null;
  movement: string | null;
  deleted_at: string | null;
};

/** A saved check-in in app terms. */
export type SavedCheckIn = Omit<CheckInForm, 'mood'> & {
  id: string;
  loggedAt: string;
  offsetMin: number | null;
  mood: Mood;
  deleted: boolean;
};

/** Turns a check-in row into app terms. Pure, so it's tested without a database. */
export function checkInFromRow(row: CheckInRow): SavedCheckIn {
  // The schema's CHECK keeps the mood to 1-5; fail loudly rather than invent one.
  if (!isOneToFive(row.mood)) throw new Error(`Not a valid mood: ${row.mood}`);
  return {
    id: row.id,
    loggedAt: row.logged_at,
    offsetMin: row.utc_offset_min,
    mood: row.mood,
    stress: isOneToFive(row.stress) ? row.stress : null,
    sleepHours: row.sleep_hours,
    movement: isMovement(row.movement) ? row.movement : null,
    deleted: row.deleted_at !== null,
  };
}

/** Values for SQL.insertCheckIn. The offset is the phone's AT loggedAt (see stoolInsertParams). */
export function checkInInsertParams(
  id: string,
  c: NewCheckIn,
  now: Date,
  utcOffsetMin: number = offsetMinutesAt(c.loggedAt),
): (string | number | null)[] {
  const nowText = now.toISOString();
  return [id, c.loggedAt.toISOString(), utcOffsetMin, c.mood, c.stress, c.sleepHours, c.movement, nowText, nowText];
}

/** Values for SQL.updateCheckIn: the answers change, never the time. */
export function checkInUpdateParams(id: string, c: NewCheckIn, now: Date): (string | number | null)[] {
  return [c.mood, c.stress, c.sleepHours, c.movement, now.toISOString(), id];
}
