// Pure logic: which database migrations still need to run?
// No database here (lib/ is pure), so it's easy to unit-test.
// db/db.ts calls this with the number it reads from PRAGMA user_version.

/** One step in the database's history (the list itself is db/migrations.ts). */
export type Migration = {
  /** The user_version the database has AFTER this step runs. */
  version: number;
  /** The SQL to run. Can hold several statements separated by semicolons. */
  sql: string;
};

/**
 * Returns the migrations a database at `current` version still needs, in order.
 *
 * Throws (a programmer or install error, never user data) when:
 * - the list isn't exactly versions 1, 2, 3... (a gap or duplicate would
 *   mean some phones skip a step), or
 * - the database is NEWER than this app knows about (e.g. an older app
 *   reinstalled over newer data). Guessing could damage data, so we stop.
 *
 * Time O(m), space O(m), where m = number of migrations (a handful).
 */
export function pendingMigrations(current: number, all: readonly Migration[]): Migration[] {
  // 1. The list must be 1, 2, 3... in order. Index 0 must be version 1, and so on.
  all.forEach((migration, index) => {
    if (migration.version !== index + 1) {
      throw new Error(
        `Migrations must be numbered 1, 2, 3... in order; found version ${migration.version} at position ${index + 1}.`,
      );
    }
  });

  // 2. The stored version must be a sensible whole number.
  if (!Number.isInteger(current) || current < 0) {
    throw new Error(`Database version ${current} is not valid.`);
  }

  // 3. A database newer than this app: don't touch it.
  const latest = all.length; // because versions are exactly 1..length
  if (current > latest) {
    throw new Error(`Database is version ${current}, but this app only knows up to version ${latest}.`);
  }

  // 4. Everything after the current version, already in order.
  return all.filter((migration) => migration.version > current);
}
