// The SQL text of every query, plus the pure helpers that build their values.
//
// Why a separate file? db/db.ts imports phone-only modules (expo-sqlite,
// expo-crypto). This file imports nothing from Expo, so the Jest test
// db/__tests__/schema.test.ts can run these EXACT statements against a real
// SQLite in Node and prove they work. Only db/ files import this.
import type { NewStool } from '@/lib/stool';

/**
 * The SQL text of each query, exported so the schema test can run them.
 */
export const SQL = {
  insertStool: `
    INSERT INTO stool_log (
      id, logged_at, passed, bristol_type,
      straining, pain, urgency, blood, mucus, black,
      note, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  // `AND deleted_at IS NULL` means undoing twice doesn't move the time.
  softDeleteStool: `
    UPDATE stool_log SET deleted_at = ?, updated_at = ?
    WHERE id = ? AND deleted_at IS NULL`,
  countLiveStools: `SELECT COUNT(*) AS count FROM stool_log WHERE deleted_at IS NULL`,
} as const;

/** SQLite stores yes/no as 1/0. */
const bit = (value: boolean): 0 | 1 => (value ? 1 : 0);

/**
 * The values for SQL.insertStool, in the same order as its `?` marks.
 * Exported (pure, no database) so the schema test can use it too.
 */
export function stoolInsertParams(id: string, input: NewStool, now: Date): (string | number | null)[] {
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
  ];
}

