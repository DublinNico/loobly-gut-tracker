/**
 * @jest-environment node
 */
/// <reference types="node" />
// What the Insights chart reads, through the real db.ts on SQLite (Stage 11, FR-15).
import { afterEach, beforeEach, expect, it, jest } from '@jest/globals';

import { getLastPooDay, getStoolFacts } from '@/db/db';
import { createTestDb, type TestDb } from '@/tests/helpers/nodeSqliteDb';

jest.mock('@/db/key', () => ({ DB_KEY_PATTERN: /^[0-9a-f]{64}$/, getOrCreateDbKey: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'unused' }));

let t: TestDb;
beforeEach(() => {
  t = createTestDb();
});
afterEach(() => t.raw.close());

function stool(id: string, iso: string, type: number | null, offset: number | null = 0, deleted = false) {
  t.raw
    .prepare(
      `INSERT INTO stool_log (id, logged_at, created_at, updated_at, utc_offset_min, deleted_at, passed, bristol_type)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(id, iso, iso, iso, offset, deleted ? iso : null, type === null ? 0 : 1, type);
}
const ids = async (first: string, last: string) => (await getStoolFacts(t.asExpo, first, last)).map((s) => s.id).sort();

it('TC-FR15-16 gives every live stool, even two of the same type on one day, and never a deleted one', async () => {
  stool('a', '2027-06-15T09:00:00.000Z', 4);
  stool('b', '2027-06-15T12:00:00.000Z', 4);
  stool('c', '2027-06-15T13:00:00.000Z', null, null);
  stool('d', '2027-06-15T14:00:00.000Z', 7, 0, true);
  expect(await ids('2027-06-14', '2027-06-20')).toEqual(['a', 'b', 'c']);
  const facts = await getStoolFacts(t.asExpo, '2027-06-15', '2027-06-15');
  expect(facts.find((s) => s.id === 'a')).toEqual({
    id: 'a', at: '2027-06-15T09:00:00.000Z', offsetMin: 0, deletedAt: null, passed: true, bristolType: 4,
  });
  expect(facts.find((s) => s.id === 'c')).toMatchObject({ offsetMin: null, passed: false, bristolType: null });
});

it('TC-FR15-16 by local day (BVA: 23:59 and 00:00 at both ends, UTC+14 and UTC-12)', async () => {
  stool('before', '2027-06-30T22:59:00.000Z', 4, 60);
  stool('first', '2027-06-30T23:00:00.000Z', 4, 60);
  stool('last', '2027-07-07T22:59:00.000Z', 4, 60);
  stool('after', '2027-07-07T23:00:00.000Z', 4, 60);
  stool('east', '2027-06-30T10:00:00.000Z', 4, 840); // 00:00 on 1 July
  stool('west', '2027-07-08T11:59:00.000Z', 4, -720); // 23:59 on 7 July
  expect(await ids('2027-07-01', '2027-07-07')).toEqual(['east', 'first', 'last', 'west']);
});

it('TC-FR15-16 the last poo: none, then its day, whatever came after without one', async () => {
  expect(await getLastPooDay(t.asExpo)).toBeNull();
  stool('a', '2027-06-10T09:00:00.000Z', 4);
  stool('b', '2027-06-12T09:00:00.000Z', null);
  stool('c', '2027-06-13T09:00:00.000Z', 4, 0, true);
  expect(await getLastPooDay(t.asExpo)).toBe('2027-06-10');
});
