/**
 * @jest-environment node
 */
// Heartburn through the real db.ts functions on SQLite (Stage 6, FR-03).
// Only expo-crypto (ids) and the key store are faked.
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import {
  getLiveReflux,
  getReflux,
  insertMeal,
  insertReflux,
  insertStool,
  listDayEntries,
  softDeleteReflux,
  updateReflux,
} from '@/db/db';
import type { NewReflux } from '@/lib/reflux';
import { NO_SYMPTOMS } from '@/lib/stool';
import type { DayRange } from '@/lib/today';
import { createTestDb, type TestDb } from '@/tests/helpers/nodeSqliteDb';

jest.mock('@/db/key', () => ({ DB_KEY_PATTERN: /^[0-9a-f]{64}$/, getOrCreateDbKey: jest.fn() }));
let mockUuid = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${++mockUuid}` }));

let t: TestDb;
beforeEach(() => {
  t = createTestDb();
});
afterEach(() => t.raw.close());

const at = (iso: string) => new Date(iso);
const episode = (over: Partial<NewReflux> = {}): NewReflux => ({
  loggedAt: at('2000-01-01T21:00:00.000Z'),
  severity: 3,
  tags: ['burning_chest', 'antacid'],
  ...over,
});
const tags = (id: string) =>
  (t.raw.prepare('SELECT tag FROM reflux_tag WHERE reflux_id = ? ORDER BY tag').all(id) as { tag: string }[]).map((r) => r.tag);
const count = (table: string) => (t.raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;

/** Makes writes whose SQL contains `match` fail. */
function breakWrites(match: string) {
  const db = t.asExpo as unknown as { runAsync: (sql: string, ...r: unknown[]) => Promise<unknown> };
  const real = db.runAsync.bind(db);
  db.runAsync = (sql, ...r) => (sql.includes(match) ? Promise.reject(new Error('disk full')) : real(sql, ...r));
}

describe('saving (TC-FR03-01, TC-FR03-02)', () => {
  it('TC-FR03-01 saves the entry and its tags', async () => {
    const id = await insertReflux(t.asExpo, episode());
    expect(await getLiveReflux(t.asExpo, id)).toMatchObject({ severity: 3, tags: ['burning_chest', 'antacid'] });
  });

  it('TC-FR03-01 if a tag fails to save, the entry is not saved either (one transaction)', async () => {
    breakWrites('INSERT INTO reflux_tag');
    await expect(insertReflux(t.asExpo, episode())).rejects.toThrow('disk full');
    expect(count('reflux_log')).toBe(0);
  });

  it('TC-FR03-02 "No heartburn" never stores tags, even if some are passed in', async () => {
    const id = await insertReflux(t.asExpo, episode({ severity: 0, tags: ['nausea'] }));
    expect(await getLiveReflux(t.asExpo, id)).toMatchObject({ severity: 0, tags: [] });
    expect(count('reflux_tag')).toBe(0);
  });
});

describe('edit, undo and delete (TC-FR06-03)', () => {
  it('updateReflux replaces severity and tags; changing to "No heartburn" clears the tags', async () => {
    const id = await insertReflux(t.asExpo, episode());
    expect(await updateReflux(t.asExpo, id, episode({ severity: 1, tags: ['burping'] }))).toBe(true);
    expect(tags(id)).toEqual(['burping']);
    expect(await updateReflux(t.asExpo, id, episode({ severity: 0, tags: [] }))).toBe(true);
    expect(await getLiveReflux(t.asExpo, id)).toMatchObject({ severity: 0, tags: [] });
  });

  it('an undone entry is not changed (returns false), and stays readable for Undo pre-fill', async () => {
    const id = await insertReflux(t.asExpo, episode());
    await softDeleteReflux(t.asExpo, id);
    expect(await updateReflux(t.asExpo, id, episode({ severity: 5, tags: [] }))).toBe(false);
    expect(await getLiveReflux(t.asExpo, id)).toBeNull();
    expect(await getReflux(t.asExpo, id)).toMatchObject({ severity: 3, deleted: true, tags: ['burning_chest', 'antacid'] });
  });

  it('if replacing the tags fails, the severity change is rolled back too', async () => {
    const id = await insertReflux(t.asExpo, episode());
    breakWrites('INSERT INTO reflux_tag');
    await expect(updateReflux(t.asExpo, id, episode({ severity: 5, tags: ['vomiting'] }))).rejects.toThrow();
    expect(await getLiveReflux(t.asExpo, id)).toMatchObject({ severity: 3, tags: ['burning_chest', 'antacid'] });
  });
});

describe("Today's list (TC-FR12-01)", () => {
  // The whole of 2000-01-01, UTC.
  const range: DayRange = { day: '2000-01-01', fromIso: '1999-12-31T10:00:00.000Z', toIso: '2000-01-02T12:00:00.000Z' };
  const fixTime = (table: string, id: string, iso: string) =>
    t.raw.prepare(`UPDATE ${table} SET logged_at = ?, utc_offset_min = 0 WHERE id = ?`).run(iso, id);

  it('stools, meals and heartburn together, newest first', async () => {
    const s = await insertStool(t.asExpo, { loggedAt: at('2000-01-01T08:00:00.000Z'), passed: true, bristolType: 4, symptoms: NO_SYMPTOMS });
    const m = await insertMeal(t.asExpo, { loggedAt: at('2000-01-01T13:00:00.000Z'), mealType: 'lunch', tags: [], description: null });
    const r = await insertReflux(t.asExpo, episode({ loggedAt: at('2000-01-01T15:00:00.000Z') }));
    const none = await insertReflux(t.asExpo, episode({ loggedAt: at('2000-01-01T07:00:00.000Z'), severity: 0, tags: [] }));
    fixTime('stool_log', s, '2000-01-01T08:00:00.000Z');
    fixTime('meal_log', m, '2000-01-01T13:00:00.000Z');
    fixTime('reflux_log', r, '2000-01-01T15:00:00.000Z');
    fixTime('reflux_log', none, '2000-01-01T07:00:00.000Z');
    const { entries, mealsFailed, refluxFailed } = await listDayEntries(t.asExpo, range);
    expect(entries.map((e) => [e.kind, e.entry.id])).toEqual([
      ['reflux', r],
      ['meal', m],
      ['stool', s],
      ['reflux', none],
    ]);
    expect([mealsFailed, refluxFailed]).toEqual([false, false]);
  });

  it('if only the heartburn read fails, stools and meals still come back (with refluxFailed)', async () => {
    const s = await insertStool(t.asExpo, { loggedAt: at('2000-01-01T08:00:00.000Z'), passed: true, bristolType: 4, symptoms: NO_SYMPTOMS });
    fixTime('stool_log', s, '2000-01-01T08:00:00.000Z');
    const db = t.asExpo as unknown as { getAllAsync: (sql: string, ...r: unknown[]) => Promise<unknown> };
    const real = db.getAllAsync.bind(db);
    db.getAllAsync = (sql, ...r) => (sql.includes('FROM reflux_log') ? Promise.reject(new Error('disk I/O')) : real(sql, ...r));
    const { entries, mealsFailed, refluxFailed } = await listDayEntries(t.asExpo, range);
    expect(entries.map((e) => e.entry.id)).toEqual([s]);
    expect([mealsFailed, refluxFailed]).toEqual([false, true]);
  });
});
