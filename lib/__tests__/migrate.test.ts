// Tests for lib/migrate.ts: which migrations still need to run.
import { describe, expect, it } from '@jest/globals';

import { pendingMigrations, type Migration } from '@/lib/migrate';

// Three fake migrations. The SQL doesn't matter here, only the numbers.
const ALL: Migration[] = [
  { version: 1, sql: 'one' },
  { version: 2, sql: 'two' },
  { version: 3, sql: 'three' },
];

describe('pendingMigrations', () => {
  it('runs everything on a brand-new database (version 0)', () => {
    expect(pendingMigrations(0, ALL).map((m) => m.version)).toEqual([1, 2, 3]);
  });

  it('runs only the newer ones after an app update', () => {
    expect(pendingMigrations(1, ALL).map((m) => m.version)).toEqual([2, 3]);
  });

  it('runs nothing when the database is up to date', () => {
    expect(pendingMigrations(3, ALL)).toEqual([]);
  });

  it('TC-EN04-09 refuses a database newer than the app (older app over newer data)', () => {
    expect(() => pendingMigrations(4, ALL)).toThrow('only knows up to version 3');
  });

  it('TC-EN04-09 refuses a list with a gap', () => {
    const gap = [ALL[0], ALL[2]]; // versions 1, 3
    expect(() => pendingMigrations(0, gap)).toThrow('numbered 1, 2, 3');
  });

  it('refuses a list with a duplicate or out of order', () => {
    expect(() => pendingMigrations(0, [ALL[0], ALL[0]])).toThrow('numbered 1, 2, 3');
    expect(() => pendingMigrations(0, [ALL[1], ALL[0]])).toThrow('numbered 1, 2, 3');
  });

  it.each([-1, 1.5, Number.NaN])('refuses a nonsense stored version (%p)', (bad) => {
    expect(() => pendingMigrations(bad, ALL)).toThrow('not valid');
  });

  it('works with an empty list', () => {
    expect(pendingMigrations(0, [])).toEqual([]);
  });
});
