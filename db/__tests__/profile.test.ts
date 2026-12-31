/**
 * @jest-environment node
 */
// DB tests for the first-launch intro flag (Stage 2b, FR-26): user_profile.
import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';

import { getWaterGoal, introSeen, markIntroSeen, markWaterGoalCelebrated, resetIntroSeen, setWaterGoal } from '@/db/db';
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

describe('water goal (#53)', () => {
  it('TC-FR05-12 a new install has no goal set (the app uses 2 L) and has never celebrated', async () => {
    expect(await getWaterGoal(t.asExpo)).toEqual({ goalMl: null, celebratedOn: null });
  });

  it('TC-FR05-12 the goal is saved and changed in the one profile row, next to the intro flag', async () => {
    await markIntroSeen(t.asExpo);
    await setWaterGoal(t.asExpo, 2500);
    await setWaterGoal(t.asExpo, 3000);
    expect((await getWaterGoal(t.asExpo)).goalMl).toBe(3000);
    expect(profile()).toHaveLength(1);
    expect(await introSeen(t.asExpo)).toBe(true); // untouched
  });

  it('TC-FR05-13 the day the popup showed is remembered (even before any other profile data)', async () => {
    await markWaterGoalCelebrated(t.asExpo, '2026-12-31');
    expect(await getWaterGoal(t.asExpo)).toEqual({ goalMl: null, celebratedOn: '2026-12-31' });
    await markWaterGoalCelebrated(t.asExpo, '2027-01-01');
    expect((await getWaterGoal(t.asExpo)).celebratedOn).toBe('2027-01-01');
  });

  it('TC-FR05-12 a goal outside 1-4 L is refused by the database', async () => {
    await expect(setWaterGoal(t.asExpo, 5000)).rejects.toThrow();
  });

  it('TC-FR05-13 a DIFFERENT goal forgets "celebrated today" (the new goal can celebrate); the same goal keeps it', async () => {
    await setWaterGoal(t.asExpo, 2000);
    await markWaterGoalCelebrated(t.asExpo, '2026-12-31');
    await setWaterGoal(t.asExpo, 2000); // same goal saved again
    expect((await getWaterGoal(t.asExpo)).celebratedOn).toBe('2026-12-31');
    await setWaterGoal(t.asExpo, 2500); // a new goal
    expect(await getWaterGoal(t.asExpo)).toEqual({ goalMl: 2500, celebratedOn: null });
  });

  it('TC-FR05-13 saving 2 L when no goal was ever picked keeps "celebrated today" (never set = 2 L)', async () => {
    await markWaterGoalCelebrated(t.asExpo, '2026-12-31'); // goal still never set
    await setWaterGoal(t.asExpo, 2000);
    expect(await getWaterGoal(t.asExpo)).toEqual({ goalMl: 2000, celebratedOn: '2026-12-31' });
  });
});

