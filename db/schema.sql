-- Loobly database schema: the CURRENT shape of every table.
--
-- This file is for humans: open it to see what the database looks like.
-- The app itself builds the database from db/migrations.ts (the bundler
-- can't import .sql files). db/__tests__/schema.test.ts checks that both
-- build exactly the same tables, so they can't drift apart.
--
-- When a later stage adds or changes a table:
--   1. add a NEW migration at the end of db/migrations.ts (never edit old ones)
--   2. update this file to match
--
-- Conventions (docs/architecture.md):
--   - ids are UUID text, made on the phone
--   - times are ISO 8601 text in UTC, e.g. 2026-12-24T09:30:00.000Z
--     (text in this format sorts in time order)
--   - yes/no columns are INTEGER 0 or 1 (SQLite has no true/false type)
--   - deleted_at NULL = live row; set = undone (soft delete, never DELETE)
--   - every LOG table (one with logged_at) also has utc_offset_min,
--     created_at, updated_at and deleted_at (docs/data-model.md; the
--     schema test fails if one is missing)
--   - utc_offset_min = minutes the phone was ahead of UTC at logged_at
--     (Dublin summer +60). NULL = UTC. The local day is
--     date(logged_at, COALESCE(utc_offset_min, 0) || ' minutes')
--     (LOCAL_DAY_SQL in db/queries.ts).

-- One row per stool log, including "Tried, nothing passed" (passed = 0).
-- utc_offset_min comes last because v2 added it with ALTER TABLE.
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
  utc_offset_min INTEGER CHECK (utc_offset_min BETWEEN -720 AND 840), -- added in v2
  CHECK ((passed = 1 AND bristol_type IS NOT NULL) OR (passed = 0 AND bristol_type IS NULL))
);

-- Speeds up "entries between these times" (Today, Insights). It only
-- contains live rows, so undone entries never slow it down.
CREATE INDEX idx_stool_log_live ON stool_log (logged_at) WHERE deleted_at IS NULL;

-- One row per meal (Stage 5). Follows the log-table rule above.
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
-- The food tags of each meal, one row per tag. The primary key stops the
-- same tag being saved twice on one meal. Allowed names: lib/meal.ts.
CREATE TABLE meal_tag (
  meal_id TEXT NOT NULL REFERENCES meal_log (id),
  tag     TEXT NOT NULL,
  PRIMARY KEY (meal_id, tag)
);

-- Meal favourites (Stage 5b). A template, not a log, so no logged_at or
-- utc_offset_min: logging one copies its values into meal_log + meal_tag,
-- so changing or removing a favourite never changes past meals. The name is
-- also the logged meal's description. Removing = soft delete (deleted_at).
-- last_used_at orders the list (most recently used first).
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
-- The favourite's tags, one row per tag (same rules as meal_tag).
CREATE TABLE meal_favourite_tag (
  favourite_id TEXT NOT NULL REFERENCES meal_favourite (id),
  tag          TEXT NOT NULL,
  PRIMARY KEY (favourite_id, tag)
);

-- Heartburn / reflux (Stage 6, FR-03). A log table (EN-05 columns).
-- severity: 1-5 = an episode (Mild ... Severe); 0 = "No heartburn", which
-- logs the day as checked but is never counted as an episode.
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
-- What you felt, when it started and what helped, one row per tag (same
-- rules as meal_tag). Allowed names: lib/reflux.ts. "No heartburn" has none.
CREATE TABLE reflux_tag (
  reflux_id TEXT NOT NULL REFERENCES reflux_log (id),
  tag       TEXT NOT NULL,
  PRIMARY KEY (reflux_id, tag)
);

-- ---------------------------------------------------------------------------
-- Water (Stage 7, FR-05). One row per glass tapped on + Glass of water; the day's
-- total is SUM(amount_ml) of live rows. − and "Remove all" = soft delete.
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- The user's profile (Stage 2b, FR-26): one row, id = 1. For now only when the
-- first-launch intro was seen; onboarding adds its answers later.
-- ---------------------------------------------------------------------------
CREATE TABLE user_profile (
  id            INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
  intro_seen_at TEXT,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL,
  -- v8 (#53): the daily water goal (NULL = 2 L; 1-4 L in 250 ml steps) and
  -- the local day (YYYY-MM-DD) the "goal reached" popup last showed.
  water_goal_ml INTEGER
    CHECK (water_goal_ml IS NULL OR (water_goal_ml BETWEEN 1000 AND 4000 AND water_goal_ml % 250 = 0)),
  water_goal_celebrated_on TEXT
);

-- ---------------------------------------------------------------------------
-- Daily mood check-in (Stage 7b, FR-04). A log table (EN-05 columns).
-- mood 1-5 = Awful ... Great; stress 1-5 = Chilled ... Very stressed; sleep in
-- half hours, 0-24. NULL = not answered (movement 'none' IS an answer).
-- The unique index: one live check-in per LOCAL day (undone ones don't count).
-- ---------------------------------------------------------------------------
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
