// The database's history, as a numbered list of changes ("migrations").
//
// How it works:
// - SQLite keeps a free number in every database file: PRAGMA user_version.
//   A brand-new database starts at 0.
// - On every launch, db/db.ts reads that number and runs each migration with
//   a higher version, in order, then saves the new number.
// - So a fresh install runs all of them, and an updated app runs only the
//   new ones. Users' existing data is kept.
//
// Rules:
// - Only ever ADD a migration at the end. Never edit or remove an old one:
//   phones that already ran it would never see the change.
// - Versions go 1, 2, 3... with no gaps (lib/migrate.ts checks this).
// - Keep db/schema.sql in sync (db/__tests__/schema.test.ts checks this).

// The Migration type lives in lib/migrate.ts (pure logic doesn't import from db/).
import type { Migration } from '@/lib/migrate';

// `readonly` stops code from accidentally pushing to or changing the list at runtime.
export const MIGRATIONS: readonly Migration[] = [
  {
    // Stage 2 (EN-04): stool logs, with soft delete and the
    // "Tried, nothing passed" rule (passed = 0 means no Bristol type).
    version: 1,
    sql: `
CREATE TABLE stool_log (
  id           TEXT PRIMARY KEY NOT NULL,
  logged_at    TEXT NOT NULL,
  passed       INTEGER NOT NULL DEFAULT 1 CHECK (passed IN (0, 1)),
  bristol_type INTEGER CHECK (bristol_type BETWEEN 1 AND 7),
  straining    INTEGER NOT NULL DEFAULT 0 CHECK (straining IN (0, 1)),
  pain         INTEGER NOT NULL DEFAULT 0 CHECK (pain IN (0, 1)),
  urgency      INTEGER NOT NULL DEFAULT 0 CHECK (urgency IN (0, 1)),
  blood        INTEGER NOT NULL DEFAULT 0 CHECK (blood IN (0, 1)),
  mucus        INTEGER NOT NULL DEFAULT 0 CHECK (mucus IN (0, 1)),
  black        INTEGER NOT NULL DEFAULT 0 CHECK (black IN (0, 1)),
  note         TEXT,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,
  deleted_at   TEXT,
  CHECK ((passed = 1 AND bristol_type IS NOT NULL) OR (passed = 0 AND bristol_type IS NULL))
);
CREATE INDEX idx_stool_log_live ON stool_log (logged_at) WHERE deleted_at IS NULL;
`,
  },
  {
    // Stage 3b (EN-05): the phone's UTC offset when the entry happened, so
    // insights can group by the user's LOCAL day (lib/localDay.ts).
    // ADD COLUMN keeps every existing row, live and undone; their offset is
    // NULL, which is read as UTC (right for them: made in Ireland in winter).
    // -720..840 minutes = UTC-12:00 to UTC+14:00.
    version: 2,
    sql: `
ALTER TABLE stool_log ADD COLUMN utc_offset_min INTEGER CHECK (utc_offset_min BETWEEN -720 AND 840);
`,
  },
  {
    // Stage 5 (FR-02 #6): meals and their food tags. Tags get their own
    // table (one row per tag) so Insights can count them in SQL; the allowed
    // tag names live in lib/meal.ts, so a new food needs no migration.
    version: 3,
    sql: `
CREATE TABLE meal_log (
  id             TEXT PRIMARY KEY NOT NULL,
  logged_at      TEXT NOT NULL,
  utc_offset_min INTEGER CHECK (utc_offset_min BETWEEN -720 AND 840),
  meal_type      TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
  description    TEXT,
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL,
  deleted_at     TEXT
);
CREATE INDEX idx_meal_log_live ON meal_log (logged_at) WHERE deleted_at IS NULL;
CREATE TABLE meal_tag (
  meal_id TEXT NOT NULL REFERENCES meal_log (id),
  tag     TEXT NOT NULL,
  PRIMARY KEY (meal_id, tag)
);
`,
  },
  {
    // Stage 5b: meal favourites (FR-02 Scenario 2). A favourite is a template,
    // not a log: logging it COPIES its values into meal_log + meal_tag.
    version: 4,
    sql: `
CREATE TABLE meal_favourite (
  id           TEXT PRIMARY KEY NOT NULL,
  name         TEXT NOT NULL CHECK (length(trim(name)) > 0),
  meal_type    TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,
  last_used_at TEXT NOT NULL,
  deleted_at   TEXT
);
CREATE INDEX idx_meal_favourite_live ON meal_favourite (last_used_at) WHERE deleted_at IS NULL;
CREATE TABLE meal_favourite_tag (
  favourite_id TEXT NOT NULL REFERENCES meal_favourite (id),
  tag          TEXT NOT NULL,
  PRIMARY KEY (favourite_id, tag)
);
`,
  },
  {
    // Stage 6: heartburn / reflux (FR-03). severity 0 = "No heartburn" (logs
    // the day, never an episode). Symptoms, "when it started" and "what
    // helped" share one tag table; the allowed names live in lib/reflux.ts.
    version: 5,
    sql: `
CREATE TABLE reflux_log (
  id             TEXT PRIMARY KEY NOT NULL,
  logged_at      TEXT NOT NULL,
  utc_offset_min INTEGER CHECK (utc_offset_min BETWEEN -720 AND 840),
  severity       INTEGER NOT NULL CHECK (severity BETWEEN 0 AND 5),
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL,
  deleted_at     TEXT
);
CREATE INDEX idx_reflux_log_live ON reflux_log (logged_at) WHERE deleted_at IS NULL;
CREATE TABLE reflux_tag (
  reflux_id TEXT NOT NULL REFERENCES reflux_log (id),
  tag       TEXT NOT NULL,
  PRIMARY KEY (reflux_id, tag)
);
`,
  },
  {
    // Stage 7: water (FR-05). One row per glass (not a running total), so
    // Undo removes exactly one glass and the day's total is a SUM of live
    // rows. amount_ml is stored (always 250 for now) so a custom glass size
    // needs no migration; the CHECK stops a typo logging 25 litres.
    version: 6,
    sql: `
CREATE TABLE water_log (
  id             TEXT PRIMARY KEY NOT NULL,
  logged_at      TEXT NOT NULL,
  utc_offset_min INTEGER CHECK (utc_offset_min BETWEEN -720 AND 840),
  amount_ml      INTEGER NOT NULL CHECK (amount_ml BETWEEN 1 AND 2000),
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL,
  deleted_at     TEXT
);
CREATE INDEX idx_water_log_live ON water_log (logged_at) WHERE deleted_at IS NULL;
`,
  },
  {
    // v7 (Stage 2b, FR-26 #33): the user's profile, ONE row (id = 1). For now
    // it only remembers when the first-launch intro was seen (or skipped), so
    // it plays once. Onboarding adds its answers as new columns later
    // (CLAUDE.md: answers saved to user_profile). Not a log table: no
    // logged_at or deleted_at (it is never "undone").
    version: 7,
    sql: `
CREATE TABLE user_profile (
  id            INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
  intro_seen_at TEXT,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);
`,
  },
  {
    // v8 (FR-05/FR-13 #53): the user's own daily water goal, and the local
    // day the "goal reached" popup last showed (so it shows once a day).
    // NULL goal = the default 2 L. 1-4 L in 250 ml steps, like the picker.
    version: 8,
    sql: `
ALTER TABLE user_profile ADD COLUMN water_goal_ml INTEGER
  CHECK (water_goal_ml IS NULL OR (water_goal_ml BETWEEN 1000 AND 4000 AND water_goal_ml % 250 = 0));
ALTER TABLE user_profile ADD COLUMN water_goal_celebrated_on TEXT;
`,
  },
  {
    // v9 (Stage 7b, FR-04 #8): the daily mood check-in. Only the mood is
    // required; NULL = that question wasn't answered (not 0, not 'none').
    // The UNIQUE index lets each LOCAL day have one live check-in: same rule
    // as LOCAL_DAY_SQL in db/queries.ts. Undone rows don't count, so you can
    // check in again after an Undo.
    version: 9,
    sql: `
CREATE TABLE check_in_log (
  id             TEXT PRIMARY KEY NOT NULL,
  logged_at      TEXT NOT NULL,
  utc_offset_min INTEGER CHECK (utc_offset_min BETWEEN -720 AND 840),
  mood           INTEGER NOT NULL CHECK (mood BETWEEN 1 AND 5),
  stress         INTEGER CHECK (stress BETWEEN 1 AND 5),
  sleep_hours    REAL CHECK (sleep_hours BETWEEN 0 AND 24 AND sleep_hours * 2 = round(sleep_hours * 2)),
  movement       TEXT CHECK (movement IN ('none', 'walk', 'workout')),
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL,
  deleted_at     TEXT
);
CREATE INDEX idx_check_in_log_live ON check_in_log (logged_at) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX idx_check_in_log_one_per_day
  ON check_in_log (date(logged_at, COALESCE(utc_offset_min, 0) || ' minutes')) WHERE deleted_at IS NULL;
`,
  },
];
