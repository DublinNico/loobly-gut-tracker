/**
 * @jest-environment node
 */
/// <reference types="node" />
// History's dots and colours, through the real db.ts on SQLite (Stage 9a, FR-29).
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { getDayMarks, getStoolDays } from '@/db/db';
import { createTestDb, type TestDb } from '@/tests/helpers/nodeSqliteDb';

jest.mock('@/db/key', () => ({ DB_KEY_PATTERN: /^[0-9a-f]{64}$/, getOrCreateDbKey: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'unused' }));

let t: TestDb;
beforeEach(() => {
  t = createTestDb();
});
afterEach(() => t.raw.close());

const TABLES = {
  stool: ['stool_log', 'passed, bristol_type', '1, 4'],
  meal: ['meal_log', 'meal_type', "'lunch'"],
  reflux: ['reflux_log', 'severity', '0'],
  checkin: ['check_in_log', 'mood', '3'],
  water: ['water_log', 'amount_ml', '250'],
} as const;
type Kind = keyof typeof TABLES;
let n = 0;
function add(kind: Kind, iso: string, offset = 0, deleted = false) {
  const [table, columns, values] = TABLES[kind];
  t.raw
    .prepare(
      `INSERT INTO ${table} (id, logged_at, created_at, updated_at, utc_offset_min, deleted_at, ${columns})
       VALUES (?, ?, ?, ?, ?, ?, ${values})`,
    )
    .run(`row-${++n}`, iso, iso, iso, offset, deleted ? iso : null);
}
/** The marks as plain, sorted lists. */
const marks = async (first: string, last: string) =>
  Object.fromEntries([...(await getDayMarks(t.asExpo, first, last))].map(([day, kinds]) => [day, [...kinds].sort()]));

describe('getDayMarks', () => {
  it.each(Object.keys(TABLES) as Kind[])('TC-FR29-02 %s marks its day once, and not when deleted', async (kind) => {
    add(kind, '2027-06-15T09:00:00.000Z');
    if (kind !== 'checkin') add(kind, '2027-06-15T12:00:00.000Z'); // the database allows one check-in a day
    add(kind, '2027-06-16T12:00:00.000Z', 0, true);
    expect(await marks('2027-06-14', '2027-06-20')).toEqual({ '2027-06-15': [kind] });
  });

  it('TC-FR29-02 all five kinds on one day', async () => {
    for (const kind of Object.keys(TABLES) as Kind[]) add(kind, '2027-06-15T12:00:00.000Z');
    expect(await marks('2027-06-15', '2027-06-15')).toEqual({
      '2027-06-15': ['checkin', 'meal', 'reflux', 'stool', 'water'],
    });
  });

  it('TC-FR29-02 days are local, and only those asked for: 23:59 and 00:00 in Dublin summer', async () => {
    add('stool', '2027-06-30T22:59:00.000Z', 60); // 23:59 on 30 June
    add('meal', '2027-06-30T23:00:00.000Z', 60); // 00:00 on 1 July
    add('water', '2027-07-07T22:59:00.000Z', 60); // 23:59 on 7 July
    add('checkin', '2027-07-07T23:00:00.000Z', 60); // 00:00 on 8 July
    expect(await marks('2027-07-01', '2027-07-07')).toEqual({ '2027-07-01': ['meal'], '2027-07-07': ['water'] });
  });

  it('TC-FR29-02 the furthest time zones are not missed', async () => {
    add('stool', '2027-06-30T10:00:00.000Z', 840); // 00:00 on 1 July, UTC+14
    add('meal', '2027-07-02T11:59:00.000Z', -720); // 23:59 on 1 July, UTC-12
    expect(await marks('2027-07-01', '2027-07-01')).toEqual({ '2027-07-01': ['meal', 'stool'] });
  });

  it('TC-FR29-02 nothing logged: an empty map', async () => {
    expect(await marks('2027-06-14', '2027-06-20')).toEqual({});
  });
});

describe('getStoolDays (the calendar\'s colours)', () => {
  function stool(iso: string, type: number | null, offset = 0, deleted = false) {
    t.raw
      .prepare(
        `INSERT INTO stool_log (id, logged_at, created_at, updated_at, utc_offset_min, deleted_at, passed, bristol_type)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(`row-${++n}`, iso, iso, iso, offset, deleted ? iso : null, type === null ? 0 : 1, type);
  }
  const days = async (first: string, last: string) =>
    Object.fromEntries(
      [...(await getStoolDays(t.asExpo, first, last))].map(([day, { results, tried }]) => [day, { results: [...results].sort(), tried }]),
    );

  it('TC-FR29-20 every kind of a day once; deleted stools never; "nothing passed" has no colour', async () => {
    stool('2027-06-15T08:00:00.000Z', 1);
    stool('2027-06-15T09:00:00.000Z', 2); // hard again
    stool('2027-06-15T10:00:00.000Z', 7);
    stool('2027-06-15T11:00:00.000Z', 4, 0, true); // undone
    stool('2027-06-16T08:00:00.000Z', null);
    expect(await days('2027-06-14', '2027-06-20')).toEqual({
      '2027-06-15': { results: ['hard', 'loose'], tried: false },
      '2027-06-16': { results: [], tried: true },
    });
  });

  it('TC-FR29-20 days are local, and only those asked for: 23:59 and 00:00 in Dublin summer, and UTC+14 / UTC-12', async () => {
    stool('2027-06-30T22:59:00.000Z', 1, 60); // 23:59 on 30 June
    stool('2027-06-30T23:00:00.000Z', 4, 60); // 00:00 on 1 July
    stool('2027-06-30T10:00:00.000Z', 1, 840); // 00:00 on 1 July, UTC+14
    stool('2027-07-02T11:59:00.000Z', 6, -720); // 23:59 on 1 July, UTC-12
    stool('2027-07-01T23:00:00.000Z', 1, 60); // 00:00 on 2 July
    expect(await days('2027-07-01', '2027-07-01')).toEqual({ '2027-07-01': { results: ['hard', 'healthy', 'loose'], tried: false } });
  });

  it('TC-FR29-20 nothing logged: an empty map', async () => {
    expect(await days('2027-06-14', '2027-06-20')).toEqual({});
  });
});
