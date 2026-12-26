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
];
