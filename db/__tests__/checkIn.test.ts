/**
 * @jest-environment node
 */
/// <reference types="node" />
// Check-ins through the real db.ts functions on SQLite (Stage 7b, FR-04 #8).
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import {
  getCheckIn,
  getCheckInForDay,
  getLiveCheckIn,
  listDayEntries,
  saveCheckIn,
  softDeleteCheckIn,
  updateCheckIn,
} from '@/db/db';
import { MIGRATIONS } from '@/db/migrations';
import { checkInInsertParams, SQL } from '@/db/queries';
import type { NewCheckIn } from '@/lib/checkIn';
import { dayRange } from '@/lib/today';
import { createTestDb, type TestDb } from '@/tests/helpers/nodeSqliteDb';

jest.mock('@/db/key', () => ({ DB_KEY_PATTERN: /^[0-9a-f]{64}$/, getOrCreateDbKey: jest.fn() }));
let mockUuid = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${++mockUuid}` }));

let t: TestDb;
beforeEach(() => {
  t = createTestDb();
});
afterEach(() => t.raw.close());

/** A local time on this machine, so the tests pass in any time zone. */
const local = (day: number, h: number, m = 0) => new Date(2027, 0, day, h, m);
const checkIn = (over: Partial<NewCheckIn> = {}): NewCheckIn => ({
  loggedAt: local(2, 10),
  mood: 4,
  stress: 2,
  sleepHours: 7.5,
  movement: 'walk',
  ...over,
});
const count = () => (t.raw.prepare('SELECT COUNT(*) AS n FROM check_in_log').get() as { n: number }).n;
/** Inserts with an exact UTC time and offset, past the app's own "one per day" step. */
const insertRaw = (id: string, iso: string, offset: number | null, over: Partial<NewCheckIn> = {}) => {
  const params = checkInInsertParams(id, checkIn({ loggedAt: new Date(iso), ...over }), new Date(iso), 0);
  params[2] = offset;
  t.raw.prepare(SQL.insertCheckIn).run(...params);
};

describe('saving', () => {
  it('TC-FR04-01 saves one check-in with its answers', async () => {
    const { id, created } = await saveCheckIn(t.asExpo, checkIn());
    expect(created).toBe(true);
    expect(await getLiveCheckIn(t.asExpo, id)).toMatchObject({ mood: 4, stress: 2, sleepHours: 7.5, movement: 'walk' });
  });

  it('TC-FR04-01 skipped questions are stored as NULL', async () => {
    const { id } = await saveCheckIn(t.asExpo, checkIn({ stress: null, sleepHours: null, movement: null }));
    expect(t.raw.prepare('SELECT stress, sleep_hours, movement FROM check_in_log WHERE id = ?').get(id)).toEqual({
      stress: null,
      sleep_hours: null,
      movement: null,
    });
  });

  it('TC-FR04-02 a second check-in that day replaces the answers and keeps the first time', async () => {
    const first = await saveCheckIn(t.asExpo, checkIn());
    const second = await saveCheckIn(t.asExpo, checkIn({ loggedAt: local(2, 21), mood: 1, stress: null }));
    expect(second).toEqual({ id: first.id, created: false });
    expect(count()).toBe(1);
    expect(await getLiveCheckIn(t.asExpo, first.id)).toMatchObject({
      mood: 1,
      stress: null,
      loggedAt: local(2, 10).toISOString(),
    });
  });

  it('TC-FR04-02 23:59 and 00:00 are two days, so two check-ins', async () => {
    await saveCheckIn(t.asExpo, checkIn({ loggedAt: local(2, 23, 59) }));
    expect((await saveCheckIn(t.asExpo, checkIn({ loggedAt: local(3, 0, 0) }))).created).toBe(true);
    expect(count()).toBe(2);
    expect(await getCheckInForDay(t.asExpo, dayRange(local(3, 9)))).toMatchObject({ loggedAt: local(3, 0).toISOString() });
    expect(await getCheckInForDay(t.asExpo, dayRange(local(4, 9)))).toBeNull();
  });
});

describe('the database refuses a second live check-in on a local day', () => {
  it('TC-FR04-02 same local day, even across two UTC days', () => {
    insertRaw('a', '2027-07-01T23:30:00.000Z', 60); // 00:30 on 2 July in Dublin
    expect(() => insertRaw('b', '2027-07-02T12:00:00.000Z', 60)).toThrow(/UNIQUE/);
    expect(() => insertRaw('c', '2027-07-01T22:30:00.000Z', 60)).not.toThrow(); // 23:30 on 1 July
  });

  it('TC-FR04-02 a missing offset counts as UTC', () => {
    insertRaw('a', '2027-01-02T01:00:00.000Z', null);
    expect(() => insertRaw('b', '2027-01-02T23:00:00.000Z', 0)).toThrow(/UNIQUE/);
  });
});

describe('undo, edit and delete (FR-06)', () => {
  it('TC-FR04-04 after Undo the row is kept, and the day can have a new check-in', async () => {
    const first = await saveCheckIn(t.asExpo, checkIn());
    await softDeleteCheckIn(t.asExpo, first.id);
    expect(await getLiveCheckIn(t.asExpo, first.id)).toBeNull();
    expect(await getCheckIn(t.asExpo, first.id)).toMatchObject({ mood: 4, deleted: true });
    const again = await saveCheckIn(t.asExpo, checkIn({ mood: 5 }));
    expect(again.created).toBe(true);
    expect(count()).toBe(2);
  });

  it('TC-FR04-04 an undone check-in is never changed', async () => {
    const { id } = await saveCheckIn(t.asExpo, checkIn());
    expect(await updateCheckIn(t.asExpo, id, checkIn({ mood: 2 }))).toBe(true);
    await softDeleteCheckIn(t.asExpo, id);
    expect(await updateCheckIn(t.asExpo, id, checkIn({ mood: 5 }))).toBe(false);
    expect(await getCheckIn(t.asExpo, id)).toMatchObject({ mood: 2 });
  });
});

describe("Today's list", () => {
  it('TC-FR04-06 includes the check-in, and says so if only that read fails', async () => {
    const { id } = await saveCheckIn(t.asExpo, checkIn());
    const range = dayRange(local(2, 12));
    expect(await listDayEntries(t.asExpo, range)).toMatchObject({
      entries: [{ kind: 'checkin', entry: { id } }],
      checkInsFailed: false,
    });
    const db = t.asExpo as unknown as { getAllAsync: (sql: string, ...r: unknown[]) => Promise<unknown> };
    const real = db.getAllAsync.bind(db);
    db.getAllAsync = (sql, ...r) => (sql.includes('FROM check_in_log') ? Promise.reject(new Error('disk I/O')) : real(sql, ...r));
    expect(await listDayEntries(t.asExpo, range)).toMatchObject({ entries: [], mealsFailed: false, checkInsFailed: true });
  });
});

describe('migration v9', () => {
  it('TC-FR04-07 upgrading a v8 database keeps its data and adds an empty table', () => {
    const db = new DatabaseSync(':memory:');
    for (const m of MIGRATIONS.filter((x) => x.version <= 8)) db.exec(m.sql);
    db.exec("INSERT INTO water_log VALUES ('w', '2027-01-01T10:00:00.000Z', 0, 250, 'x', 'x', NULL)");
    db.exec(MIGRATIONS.find((x) => x.version === 9)!.sql);
    expect(db.prepare('SELECT COUNT(*) AS n FROM water_log').get()).toEqual({ n: 1 });
    expect(db.prepare('SELECT COUNT(*) AS n FROM check_in_log').get()).toEqual({ n: 0 });
    db.close();
  });

  it.each([
    ['mood 0', { mood: 0 }],
    ['mood 6', { mood: 6 }],
    ['stress 0', { stress: 0 }],
    ['stress 6', { stress: 6 }],
    ['sleep -0.5', { sleepHours: -0.5 }],
    ['sleep 24.5', { sleepHours: 24.5 }],
    ['sleep 7.25', { sleepHours: 7.25 }],
    ['movement run', { movement: 'run' }],
  ])('TC-FR04-07 refuses %s', (_name, over) => {
    expect(() => insertRaw('x', '2027-01-02T10:00:00.000Z', 0, over as Partial<NewCheckIn>)).toThrow(/CHECK/);
  });

  it.each([0, 0.5, 23.5, 24])('TC-FR04-07 accepts %p hours of sleep', (sleepHours) => {
    expect(() => insertRaw('x', '2027-01-02T10:00:00.000Z', 0, { sleepHours })).not.toThrow();
  });
});
