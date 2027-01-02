// Tests for db/db.ts and db/seed.ts: opening the database (encryption guard,
// migrations) and the stool queries. Uses a small FAKE database object that
// records what SQL it was sent, so we can check the order and the rules
// without a phone. (The SQL itself is tested in real SQLite by schema.test.ts.)
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import { countLiveStools, getStool, initDatabase, insertStool, softDeleteStool } from '@/db/db';
import { getOrCreateDbKey } from '@/db/key';
import { MIGRATIONS } from '@/db/migrations';
import { SQL } from '@/db/queries';
import { seedDevData } from '@/db/seed';
import { NO_SYMPTOMS } from '@/lib/stool';

// Fakes for the phone-only modules db.ts uses.
jest.mock('@/db/key', () => ({
  DB_KEY_PATTERN: /^[0-9a-f]{64}$/,
  getOrCreateDbKey: jest.fn(),
}));
jest.mock('expo-crypto', () => ({ randomUUID: jest.fn(() => 'uuid-1') }));

const KEY = 'cd'.repeat(32);

type FakeOptions = {
  /** Is this SQLite build SQLCipher? */
  cipher?: boolean;
  /** The schema version already stored in the file. */
  version?: number;
  /** Make any SQL containing this text fail. */
  failOn?: string;
  /** What COUNT(*) returns. */
  count?: number;
};

/**
 * A pretend database. `log` lists every statement (reads and writes) in order, plus BEGIN /
 * COMMIT / ROLLBACK around transactions. `version` only changes when a
 * transaction COMMITs, like real SQLite.
 */
function fakeDb({ cipher = false, version = 0, failOn, count = 0 }: FakeOptions = {}) {
  const state = { version, pendingVersion: version, log: [] as string[], runs: [] as unknown[][] };

  const exec = async (sql: string) => {
    state.log.push(sql.trim());
    if (failOn && sql.includes(failOn)) throw new Error(`fake failure on ${failOn}`);
    const set = sql.match(/PRAGMA user_version = (\d+)/);
    if (set) state.pendingVersion = Number(set[1]);
  };

  const db = {
    execAsync: jest.fn(exec),
    runAsync: jest.fn(async (sql: string, params: unknown[]) => {
      state.log.push(sql.trim());
      state.runs.push(params);
    }),
    // Reads are logged too, so tests can check the key comes before ANY statement.
    getFirstAsync: jest.fn(async (sql: string) => {
      state.log.push(sql.trim());
      if (sql === 'PRAGMA cipher_version') return cipher ? { cipher_version: '4.6.1' } : null;
      if (sql === 'PRAGMA user_version') return { user_version: state.version };
      if (sql === SQL.countLiveStools) return { count };
      return null;
    }),
    withTransactionAsync: jest.fn(async (task: () => Promise<void>) => {
      state.log.push('BEGIN');
      try {
        await task();
        state.version = state.pendingVersion;
        state.log.push('COMMIT');
      } catch (e) {
        state.pendingVersion = state.version;
        state.log.push('ROLLBACK');
        throw e;
      }
    }),
  };
  return { db: db as unknown as SQLiteDatabase, state };
}

// __DEV__ is true in tests; some tests pretend to be a release build.
const realDev = __DEV__;
const setDev = (value: boolean) => {
  (globalThis as unknown as { __DEV__: boolean }).__DEV__ = value;
};

beforeEach(() => {
  jest.clearAllMocks(); // forget calls made by earlier tests
  jest.mocked(getOrCreateDbKey).mockResolvedValue(KEY);
  jest.spyOn(console, 'warn').mockImplementation(() => {}); // hide the expected warning
});
afterEach(() => {
  setDev(realDev);
  jest.restoreAllMocks();
});

describe('initDatabase: encryption', () => {
  it('TC-EN04-11 a release build without SQLCipher refuses to start and writes nothing', async () => {
    setDev(false);
    const { db, state } = fakeDb({ cipher: false });

    await expect(initDatabase(db)).rejects.toThrow('no database encryption');
    // Only the key and the encryption check ran: no settings, no tables, no data.
    expect(state.log).toEqual([`PRAGMA key = "x'${KEY}'"`, 'PRAGMA cipher_version']);
  });

  it('TC-EN04-13 with SQLCipher, the key is the very first statement (before any read)', async () => {
    const { db, state } = fakeDb({ cipher: true });

    await initDatabase(db);

    expect(state.log[0]).toBe(`PRAGMA key = "x'${KEY}'"`);
    expect(state.log[1]).toBe('PRAGMA cipher_version');
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('TC-EN04-13 a release build WITH SQLCipher starts normally', async () => {
    setDev(false);
    const { db, state } = fakeDb({ cipher: true });

    await initDatabase(db);
    expect(state.version).toBe(MIGRATIONS.length);
  });

  it('in Expo Go (no SQLCipher, development) it still sends the key first, then warns and carries on', async () => {
    const { db, state } = fakeDb({ cipher: false });

    await initDatabase(db);

    // Plain SQLite ignores the key PRAGMA, so sending it is harmless.
    expect(state.log[0]).toBe(`PRAGMA key = "x'${KEY}'"`);
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('NOT encrypted'));
    expect(state.version).toBe(MIGRATIONS.length);
  });

  it('in the browser preview it never asks for a key (SecureStore has no web version)', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    const { db, state } = fakeDb({ cipher: false });

    await initDatabase(db);

    expect(getOrCreateDbKey).not.toHaveBeenCalled();
    expect(state.log.some((sql) => sql.startsWith('PRAGMA key'))).toBe(false);
  });

  it('refuses a malformed key before it reaches the SQL', async () => {
    jest.mocked(getOrCreateDbKey).mockResolvedValue(`x'; DROP TABLE stool_log; --`);
    const { db, state } = fakeDb({ cipher: true });

    await expect(initDatabase(db)).rejects.toThrow('Invalid database key');
    expect(state.log).toEqual([]);
  });
});

describe('initDatabase: migrations', () => {
  it('a brand-new database runs every migration inside a transaction', async () => {
    const { db, state } = fakeDb({ version: 0 });

    await initDatabase(db);

    expect(state.version).toBe(MIGRATIONS.length);
    const begin = state.log.indexOf('BEGIN');
    expect(state.log[begin + 1]).toContain('CREATE TABLE stool_log');
    expect(state.log[begin + 2]).toBe(`PRAGMA user_version = 1`);
    expect(state.log[begin + 3]).toBe('COMMIT');
  });

  it('an up-to-date database runs no migrations', async () => {
    const { db, state } = fakeDb({ version: MIGRATIONS.length });

    await initDatabase(db);

    expect(state.log).not.toContain('BEGIN');
  });

  it('TC-EN04-14 a failed migration rolls back and is not recorded as done', async () => {
    const { db, state } = fakeDb({ version: 0, failOn: 'CREATE TABLE stool_log' });

    await expect(initDatabase(db)).rejects.toThrow('fake failure');
    expect(state.log).toContain('ROLLBACK');
    expect(state.version).toBe(0); // next launch will try again
  });

  it('turns on WAL and foreign keys', async () => {
    const { db, state } = fakeDb();
    await initDatabase(db);
    expect(state.log).toContain('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  });
});

describe('stool queries', () => {
  it('insertStool saves with a new UUID and returns it', async () => {
    const { db, state } = fakeDb();

    const id = await insertStool(db, { passed: true, bristolType: 4, loggedAt: new Date(), symptoms: NO_SYMPTOMS });

    expect(id).toBe('uuid-1');
    expect(state.log[0]).toBe(SQL.insertStool.trim());
    expect(state.runs[0][0]).toBe('uuid-1');
  });

  it('softDeleteStool sets deleted_at for that id (never a DELETE)', async () => {
    const { db, state } = fakeDb();

    await softDeleteStool(db, 'abc');

    expect(state.log[0]).toBe(SQL.softDeleteStool.trim());
    expect(state.log.join(' ')).not.toMatch(/\bDELETE\b/);
    const [deletedAt, updatedAt, id] = state.runs[0];
    expect(id).toBe('abc');
    expect(deletedAt).toBe(updatedAt);
  });

  it('countLiveStools returns the live count', async () => {
    await expect(countLiveStools(fakeDb({ count: 7 }).db)).resolves.toBe(7);
  });

  it('treats "no row" from SQLite as 0 (count and schema version)', async () => {
    const { db, state } = fakeDb();
    jest.mocked(db.getFirstAsync).mockResolvedValue(null); // every read finds nothing
    await expect(countLiveStools(db)).resolves.toBe(0);

    // A missing user_version counts as a brand-new database: all migrations run.
    await initDatabase(db);
    expect(state.log).toContain(`PRAGMA user_version = ${MIGRATIONS.length}`);
  });

  it('getStool returns null for an unknown id, and converts a found row', async () => {
    const { db } = fakeDb();
    jest.mocked(db.getFirstAsync).mockResolvedValueOnce(null);
    await expect(getStool(db, 'nope')).resolves.toBeNull();

    jest.mocked(db.getFirstAsync).mockResolvedValueOnce({
      id: 'a', passed: 1, bristol_type: 4, straining: 0, pain: 1, urgency: 0, blood: 0, mucus: 0, black: 0, deleted_at: null,
    });
    await expect(getStool(db, 'a')).resolves.toMatchObject({ id: 'a', passed: true, bristolType: 4, deleted: false });
    expect(db.getFirstAsync).toHaveBeenLastCalledWith(SQL.getStool, ['a']);
  });
});

describe('seedDevData', () => {
  it('adds the fake stools in one transaction, then a meal, a heartburn log and a check-in for 13 days', async () => {
    const { db, state } = fakeDb();

    const added = await seedDevData(db);

    expect(added).toBeGreaterThan(0);
    // Each meal is two writes: the meal and its tag.
    expect(state.runs).toHaveLength(added + 13);
    expect(state.log.filter((s) => s === 'BEGIN')).toHaveLength(1 + 3 * 13);
  });

  it('refuses to run in a release build', async () => {
    setDev(false);
    await expect(seedDevData(fakeDb().db)).rejects.toThrow('only for development');
  });
});
