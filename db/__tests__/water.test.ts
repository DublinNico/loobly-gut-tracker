/**
 * @jest-environment node
 */
// Water through the real db.ts functions on SQLite (Stage 7, FR-05).
// Only expo-crypto (ids) and the key store are faked.
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { insertWater, removeAllWater, removeLastWater, waterTotalForDay } from '@/db/db';
import { SQL, waterInsertParams } from '@/db/queries';
import { dayRange, type DayRange } from '@/lib/today';
import { createTestDb, type TestDb } from '@/tests/helpers/nodeSqliteDb';

jest.mock('@/db/key', () => ({ DB_KEY_PATTERN: /^[0-9a-f]{64}$/, getOrCreateDbKey: jest.fn() }));
let mockUuid = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${++mockUuid}` }));

let t: TestDb;
beforeEach(() => {
  t = createTestDb();
});
afterEach(() => t.raw.close());

/** The local day 2026-07-01 for a phone at UTC+1 (Dublin summer), as Today builds it. */
const JULY_1: DayRange = {
  day: '2026-07-01',
  fromIso: '2026-06-30T10:00:00.000Z',
  toIso: '2026-07-02T12:00:00.000Z',
};
/** Puts a glass in at an exact UTC time and offset, as insertWater would. */
function addAt(id: string, utcIso: string, offsetMin: number, ml = 250) {
  t.raw.prepare(SQL.insertWater).run(...waterInsertParams(id, ml, new Date(utcIso), offsetMin));
}
const live = () =>
  (t.raw.prepare('SELECT id FROM water_log WHERE deleted_at IS NULL ORDER BY id').all() as { id: string }[]).map((r) => r.id);
const rows = () =>
  t.raw.prepare('SELECT id, amount_ml, deleted_at FROM water_log ORDER BY id').all() as {
    id: string;
    amount_ml: number;
    deleted_at: string | null;
  }[];

describe('insertWater', () => {
  it('TC-FR05-01 saves one row per glass (250 ml) and returns its id', async () => {
    const a = await insertWater(t.asExpo);
    const b = await insertWater(t.asExpo);
    expect(a).not.toBe(b);
    expect(rows()).toEqual([
      { id: a, amount_ml: 250, deleted_at: null },
      { id: b, amount_ml: 250, deleted_at: null },
    ]);
    expect(await waterTotalForDay(t.asExpo, dayRange(new Date()))).toBe(500);
  });

  it('TC-FR05-01 stores the time and the phone\'s offset at that time', async () => {
    const now = new Date('2026-07-01T09:30:00.000Z');
    const id = await insertWater(t.asExpo, 250, now);
    const row = t.raw.prepare('SELECT logged_at, utc_offset_min, created_at FROM water_log WHERE id = ?').get(id) as {
      logged_at: string;
      utc_offset_min: number;
      created_at: string;
    };
    expect(row.logged_at).toBe('2026-07-01T09:30:00.000Z');
    expect(row.created_at).toBe(row.logged_at);
    expect(row.utc_offset_min).toBe(-now.getTimezoneOffset() || 0);
  });
});

describe('waterTotalForDay', () => {
  it('TC-FR05-03 is 0 with no water logged', async () => {
    expect(await waterTotalForDay(t.asExpo, JULY_1)).toBe(0);
  });

  it('TC-FR05-03 counts live glasses only (an undone glass never counts)', async () => {
    addAt('w1', '2026-07-01T08:00:00.000Z', 60);
    addAt('w2', '2026-07-01T09:00:00.000Z', 60);
    addAt('w3', '2026-07-01T10:00:00.000Z', 60);
    t.raw.prepare(SQL.softDeleteWater).run('x', 'x', 'w2'); // removed earlier
    expect(await waterTotalForDay(t.asExpo, JULY_1)).toBe(500);
  });

  it('TC-FR05-03 uses the local day, not the UTC date (Dublin summer midnight)', async () => {
    addAt('late', '2026-06-30T22:59:00.000Z', 60); // 23:59 local on 30 June: not today
    addAt('first', '2026-06-30T23:00:00.000Z', 60); // 00:00 local on 1 July: today
    addAt('last', '2026-07-01T22:59:00.000Z', 60); // 23:59 local on 1 July: today
    addAt('next', '2026-07-01T23:00:00.000Z', 60); // 00:00 local on 2 July: not today
    expect(await waterTotalForDay(t.asExpo, JULY_1)).toBe(500);
  });

  it('TC-FR05-03 adds amounts, not rows (a bigger amount counts in full)', async () => {
    addAt('a', '2026-07-01T08:00:00.000Z', 60, 250);
    addAt('b', '2026-07-01T09:00:00.000Z', 60, 2000);
    expect(await waterTotalForDay(t.asExpo, JULY_1)).toBe(2250);
  });
});

describe('removing water any time (− and Remove all)', () => {
  it('TC-FR05-09 − takes off the newest live glass of that day only, one per call; null when none left', async () => {
    addAt('old', '2026-06-30T12:00:00.000Z', 60); // yesterday: never touched
    addAt('a', '2026-07-01T08:00:00.000Z', 60);
    addAt('b', '2026-07-01T09:00:00.000Z', 60);
    expect(await removeLastWater(t.asExpo, JULY_1)).toEqual({ ids: ['b'], ml: 250 });
    expect(await removeLastWater(t.asExpo, JULY_1)).toEqual({ ids: ['a'], ml: 250 });
    expect(await removeLastWater(t.asExpo, JULY_1)).toBeNull();
    expect(rows().find((r) => r.id === 'old')!.deleted_at).toBeNull();
    expect(rows()).toHaveLength(3); // soft delete only
  });

  it('TC-FR05-09 Remove all takes off every live glass of that day (none from other days) and says how much', async () => {
    addAt('old', '2026-06-30T12:00:00.000Z', 60);
    for (let i = 0; i < 56; i++) addAt(`g${i}`, `2026-07-01T${String(8 + Math.floor(i / 6)).padStart(2, '0')}:${String((i % 6) * 10).padStart(2, '0')}:00.000Z`, 60);
    const removed = await removeAllWater(t.asExpo, JULY_1);
    expect(removed.ids).toHaveLength(56);
    expect(removed.ml).toBe(14000); // the 14 L case
    expect(await waterTotalForDay(t.asExpo, JULY_1)).toBe(0);
    expect(live()).toEqual(['old']);
    expect(await removeAllWater(t.asExpo, JULY_1)).toEqual({ ids: [], ml: 0 });
  });
});

