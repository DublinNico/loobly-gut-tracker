/**
 * @jest-environment node
 */
/// <reference types="node" />
// What the streak and XP are counted from, through the real db.ts on SQLite
// (Stage 8, FR-13 #17).
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { getProgress } from '@/db/db';
import { createTestDb, type TestDb } from '@/tests/helpers/nodeSqliteDb';

jest.mock('@/db/key', () => ({ DB_KEY_PATTERN: /^[0-9a-f]{64}$/, getOrCreateDbKey: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'unused' }));

let t: TestDb;
beforeEach(() => {
  t = createTestDb();
});
afterEach(() => t.raw.close());

// The columns each kind needs besides the shared ones.
const KINDS = {
  stools: ['stool_log', 'passed, bristol_type', '1, 4'],
  meals: ['meal_log', 'meal_type', "'lunch'"],
  heartburn: ['reflux_log', 'severity', '0'], // "No heartburn" counts too
  checkIns: ['check_in_log', 'mood', '3'],
  waterDays: ['water_log', 'amount_ml', '250'],
} as const;
type Kind = keyof typeof KINDS;
let n = 0;
/** Adds a row with an exact UTC time and saved offset. */
function add(kind: Kind, iso: string, offset: number | null = 0, deleted = false) {
  const [table, columns, values] = KINDS[kind];
  t.raw
    .prepare(
      `INSERT INTO ${table} (id, logged_at, created_at, updated_at, utc_offset_min, deleted_at, ${columns})
       VALUES (?, ?, ?, ?, ?, ?, ${values})`,
    )
    .run(`row-${++n}`, iso, iso, iso, offset, deleted ? iso : null);
}
const none = { stools: 0, meals: 0, heartburn: 0, checkIns: 0, waterDays: 0 };

describe('getProgress', () => {
  it('TC-FR13-04 an empty database: no days, all counts 0', async () => {
    expect(await getProgress(t.asExpo)).toEqual({ days: [], counts: none });
  });

  it.each(Object.keys(KINDS) as Kind[])('TC-FR13-04 %s alone makes a logged day and one count', async (kind) => {
    add(kind, '2027-06-15T12:00:00.000Z');
    expect(await getProgress(t.asExpo)).toEqual({ days: ['2027-06-15'], counts: { ...none, [kind]: 1 } });
  });

  it.each(Object.keys(KINDS) as Kind[])('TC-FR13-04 a deleted row of %s never counts', async (kind) => {
    add(kind, '2027-06-15T12:00:00.000Z', 0, true);
    expect(await getProgress(t.asExpo)).toEqual({ days: [], counts: none });
  });

  it.each(Object.keys(KINDS) as Kind[])('TC-FR21-06 leaving out one entry of %s gives the numbers from before it', async (kind) => {
    add('meals', '2027-06-14T12:00:00.000Z');
    const before = await getProgress(t.asExpo);
    add(kind, '2027-06-15T12:00:00.000Z');
    expect(await getProgress(t.asExpo)).not.toEqual(before);
    expect(await getProgress(t.asExpo, `row-${n}`)).toEqual(before);
  });

  it('TC-FR21-06 a day keeps its other entries, and an unknown id leaves nothing out', async () => {
    add('stools', '2027-06-15T09:00:00.000Z');
    add('stools', '2027-06-15T12:00:00.000Z');
    expect(await getProgress(t.asExpo, `row-${n}`)).toEqual({ days: ['2027-06-15'], counts: { ...none, stools: 1 } });
    expect(await getProgress(t.asExpo, 'unknown')).toEqual(await getProgress(t.asExpo));
  });

  it('TC-FR13-04 "Tried, nothing passed" counts as a log', async () => {
    t.raw.exec(`INSERT INTO stool_log (id, logged_at, created_at, updated_at, utc_offset_min, passed)
                VALUES ('tried', '2027-06-15T12:00:00.000Z', '2027-06-15T12:00:00.000Z', '2027-06-15T12:00:00.000Z', 0, 0)`);
    expect(await getProgress(t.asExpo)).toEqual({ days: ['2027-06-15'], counts: { ...none, stools: 1 } });
  });

  it('TC-FR13-04 days are local: 23:59 and 00:00 in Dublin summer are two days', async () => {
    add('stools', '2027-07-01T22:59:00.000Z', 60); // 23:59 on 1 July
    add('meals', '2027-07-01T23:00:00.000Z', 60); // 00:00 on 2 July
    expect((await getProgress(t.asExpo)).days).toEqual(['2027-07-02', '2027-07-01']);
  });

  it('TC-FR13-04 several logs on one day are one day, newest day first', async () => {
    add('stools', '2027-06-14T08:00:00.000Z');
    add('stools', '2027-06-15T08:00:00.000Z');
    add('meals', '2027-06-15T13:00:00.000Z', null); // no saved offset = UTC
    expect(await getProgress(t.asExpo)).toEqual({
      days: ['2027-06-15', '2027-06-14'],
      counts: { ...none, stools: 2, meals: 1 },
    });
  });

  it('TC-FR13-04 water counts local days, not glasses', async () => {
    for (const hour of ['08', '12', '18']) add('waterDays', `2027-06-15T${hour}:00:00.000Z`);
    add('waterDays', '2027-06-15T23:30:00.000Z', 60); // 00:30 on 16 June
    expect((await getProgress(t.asExpo)).counts.waterDays).toBe(2);
  });
});
