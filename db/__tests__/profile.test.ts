/**
 * @jest-environment node
 */
// DB tests for the first-launch intro flag (Stage 2b, FR-26): user_profile.
import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';

import { introSeen, markIntroSeen, resetIntroSeen } from '@/db/db';
import { createTestDb, type TestDb } from '@/tests/helpers/nodeSqliteDb';

let t: TestDb;
beforeEach(() => {
  t = createTestDb();
});
afterEach(() => t.raw.close());

const profile = () => t.raw.prepare('SELECT * FROM user_profile').all() as { id: number; intro_seen_at: string | null }[];

describe('first-launch intro flag', () => {
  it('TC-FR26-01 a new install has not seen the intro', async () => {
    expect(await introSeen(t.asExpo)).toBe(false);
  });

  it('TC-FR26-01 once marked, it stays seen; marking again keeps the FIRST time and one row', async () => {
    await markIntroSeen(t.asExpo, new Date('2026-12-30T10:00:00.000Z'));
    expect(await introSeen(t.asExpo)).toBe(true);
    await markIntroSeen(t.asExpo, new Date('2026-12-31T10:00:00.000Z'));
    expect(profile()).toEqual([expect.objectContaining({ id: 1, intro_seen_at: '2026-12-30T10:00:00.000Z' })]);
  });

  it('TC-FR26-01 the dev gallery can make it show again on the next launch', async () => {
    await markIntroSeen(t.asExpo);
    await resetIntroSeen(t.asExpo);
    expect(await introSeen(t.asExpo)).toBe(false);
  });
});
