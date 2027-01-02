/**
 * @jest-environment node
 */
// Heartburn days, average sleep and Gus's pattern on Insights (Stage 11b, FR-15 #19, FR-16 #20).
import { describe, expect, it } from '@jest/globals';

import { averageSleep, heartburnDays } from '@/lib/insights/averages';
import type { CheckInFact, MealFact, RefluxFact, StoolFact } from '@/lib/insights/facts';
import { bestPattern } from '@/lib/insights/pattern';
import { addDays } from '@/lib/localDay';
import { makeSeedPattern } from '@/lib/seedPattern';

let n = 0;
const fact = (day: string, hour = 12) => ({
  id: `f${++n}`,
  at: `${day}T${String(hour).padStart(2, '0')}:00:00.000Z`,
  offsetMin: 0,
  deletedAt: null,
});
const reflux = (day: string, severity: RefluxFact['severity'], hour?: number): RefluxFact => ({ ...fact(day, hour), severity });
const night = (day: string, sleepHours: number | null): CheckInFact => ({ ...fact(day), sleepHours });
const UNDONE = { deletedAt: '2026-12-31T00:00:00.000Z' };
const WEEK = ['2026-12-28', '2026-12-29', '2026-12-30'];

describe('heartburnDays', () => {
  it('TC-FR15-19 counts days, not episodes; only "No heartburn" is 0; nothing logged is unknown', () => {
    expect(heartburnDays([reflux(WEEK[0], 1), reflux(WEEK[0], 5), reflux(WEEK[1], 0), reflux(WEEK[2], 2)], WEEK)).toBe(2);
    expect(heartburnDays([reflux(WEEK[0], 0)], WEEK)).toBe(0);
    expect(heartburnDays([], WEEK)).toBeNull();
  });

  it('TC-FR15-19 leaves out undone logs and other days, by local day (BVA: 23:59 / 00:00 in summer time)', () => {
    expect(heartburnDays([{ ...reflux(WEEK[0], 3), ...UNDONE }, reflux('2026-12-27', 3)], WEEK)).toBeNull();
    const late = (at: string): RefluxFact => ({ ...reflux('2027-06-30', 3), at, offsetMin: 60 });
    expect(heartburnDays([late('2027-06-30T22:59:00.000Z')], ['2027-06-30'])).toBe(1);
    expect(heartburnDays([late('2027-06-30T23:00:00.000Z')], ['2027-06-30'])).toBeNull();
  });
});

describe('averageSleep', () => {
  it('TC-FR15-20 averages the nights answered: 0 hours counts, unanswered never does', () => {
    expect(averageSleep([night(WEEK[0], 7), night(WEEK[1], 8.5), night(WEEK[2], null)], WEEK)).toBe(7.75);
    expect(averageSleep([night(WEEK[0], 0), night(WEEK[1], 8)], WEEK)).toBe(4);
    expect(averageSleep([night(WEEK[0], null)], WEEK)).toBeNull();
    expect(averageSleep([], WEEK)).toBeNull();
  });

  it('TC-FR15-20 leaves out undone check-ins and other days', () => {
    expect(averageSleep([night(WEEK[0], 6), { ...night(WEEK[1], 1), ...UNDONE }, night('2026-12-27', 1)], WEEK)).toBe(6);
  });
});

describe('bestPattern', () => {
  const FROM = '2026-10-01';
  const NOW = new Date('2027-06-01T12:00:00.000Z'); // long after every meal below
  const NONE = { meals: [] as MealFact[], reflux: [] as RefluxFact[], stools: [] as StoolFact[] };
  const meal = (day: string, ...tags: string[]): MealFact => ({ ...fact(day), tags });
  /** One lunch a day with these tags, and heartburn an hour later on the days that say so. */
  function lunches(list: [tag: string, hit: boolean][]) {
    const days = list.map((_, i) => addDays(FROM, i));
    return {
      ...NONE,
      meals: list.map(([tag], i) => meal(days[i], tag)),
      reflux: list.map(([, hit], i) => reflux(days[i], hit ? 3 : 0, hit ? 13 : 20)),
    };
  }
  const times = (count: number, tag: string, hits: number) =>
    Array.from({ length: count }, (_, i): [string, boolean] => [tag, i < hits]);

  it('TC-FR16-01 finds the food heartburn came after most, with both counts', () => {
    const result = bestPattern(lunches([...times(6, 'spicy', 5), ...times(8, 'none_of_these', 1)]), FROM, NOW);
    expect(result).toEqual({
      status: 'found',
      pattern: { outcome: 'heartburn', tag: 'spicy', withTag: { hits: 5, n: 6, rate: 5 / 6 }, withoutTag: { hits: 1, n: 8, rate: 1 / 8 } },
    });
  });

  it.each([[4, 5, 'needMore'], [5, 4, 'needMore'], [5, 5, 'found']])(
    'TC-FR16-02 %i meals with the food and %i without (BVA): %s',
    (withTag, without, status) => {
      const facts = lunches([...times(withTag, 'dairy', withTag), ...times(without, 'none_of_these', 0)]);
      expect(bestPattern(facts, FROM, NOW).status).toBe(status);
    },
  );

  it.each([[2, 'none'], [3, 'found']])('TC-FR16-02 a gap of 20 in 100 is the least (BVA): %i of 5 against 2 of 5 is "%s"', (hits, status) => {
    expect(bestPattern(lunches([...times(5, 'dairy', hits), ...times(5, 'none_of_these', 2)]), FROM, NOW).status).toBe(status);
  });

  it('TC-FR16-02 a gap just under 20 in 100 is nothing', () => {
    // 4 of 10 against 21 of 100 is 0.19.
    const facts = lunches([...times(10, 'dairy', 4), ...times(100, 'none_of_these', 21)]);
    expect(bestPattern(facts, FROM, NOW).status).toBe('none');
  });

  it('TC-FR16-02 less heartburn with a food is never shown as a pattern', () => {
    const facts = lunches([...times(6, 'fruit', 0), ...times(6, 'none_of_these', 6)]);
    expect(bestPattern(facts, FROM, NOW).status).toBe('none');
  });

  it('TC-FR16-02 two equal gaps: the one with more meals behind it', () => {
    // Dairy 4 of 5 against 6 of 15, spicy 7 of 10 against 3 of 10: both 0.4. One meal has both.
    const facts = lunches([
      ...times(5, 'dairy', 4),
      ...times(9, 'spicy', 6),
      ...times(6, 'none_of_these', 0),
    ]);
    facts.meals[0] = { ...facts.meals[0], tags: ['dairy', 'spicy'] };
    expect(bestPattern(facts, FROM, NOW)).toMatchObject({ pattern: { tag: 'spicy', withTag: { hits: 7, n: 10 }, withoutTag: { hits: 3, n: 10 } } });
  });

  const stool = (day: string, type: number): StoolFact => ({ ...fact(day, 10), passed: true, bristolType: type });
  /** A meal at noon and a stool the next morning, with two clear days between each pair. */
  function mornings(list: [tag: string, type: number][], first = 3) {
    const day = (i: number) => addDays(FROM, first + i * 4);
    return { ...NONE, meals: list.map(([tag], i) => meal(day(i), tag)), stools: list.map(([, type], i) => stool(addDays(day(i), 1), type)) };
  }
  const five = (tag: string, type: number) => Array.from({ length: 5 }, (): [string, number] => [tag, type]);

  it('TC-FR16-03 loose stools: types 6 and 7 after a food, type 5 is not one', () => {
    expect(bestPattern(mornings([...five('dairy', 6), ...five('none_of_these', 4)]), FROM, NOW)).toMatchObject({
      status: 'found',
      pattern: { outcome: 'loose', tag: 'dairy', withTag: { hits: 5, n: 5 }, withoutTag: { hits: 0, n: 5 } },
    });
    expect(bestPattern(mornings([...five('dairy', 5), ...five('none_of_these', 4)]), FROM, NOW).status).toBe('none');
  });

  it('TC-FR16-03 stools in the first two days read are left out: their meals were not all read', () => {
    // The first stool is on the 2nd day, then the 3rd: 4 left after dairy, or all 5.
    const from = (first: number) => bestPattern(mornings([...five('dairy', 6), ...five('none_of_these', 4)], first), FROM, NOW).status;
    expect(from(0)).toBe('needMore');
    expect(from(1)).toBe('found');
  });

  it('TC-FR16-02 a meal waits until its 3 hours are over (BVA), hit or not', () => {
    const facts = lunches([...times(5, 'none_of_these', 0), ...times(5, 'dairy', 5)]);
    const last = Date.parse(facts.meals[9].at);
    const after = (hours: number, ms = 0) => bestPattern(facts, FROM, new Date(last + hours * 3_600_000 + ms)).status;
    expect(after(3, -1)).toBe('needMore'); // only 4 dairy meals are known yet
    expect(after(3)).toBe('found');
  });

  it('TC-FR16-03 "Large meal" and "Lay down" count for heartburn, never for loose stools', () => {
    for (const tag of ['large_meal', 'lying_down_3h']) {
      const withFood = <F extends { meals: MealFact[] }>(facts: F): F => ({
        ...facts,
        meals: facts.meals.map((m) => (m.tags[0] === tag ? { ...m, tags: [tag, 'none_of_these'] } : m)),
      });
      expect(bestPattern(withFood(lunches([...times(5, tag, 5), ...times(5, 'none_of_these', 0)])), FROM, NOW)).toMatchObject({ pattern: { tag, outcome: 'heartburn' } });
      expect(bestPattern(withFood(mornings([...five(tag, 7), ...five('none_of_these', 4)])), FROM, NOW).status).toBe('needMore');
    }
  });

  it('TC-FR16-02 undone entries never make a pattern', () => {
    const facts = lunches([...times(6, 'spicy', 6), ...times(6, 'none_of_these', 0)]);
    expect(bestPattern({ ...facts, meals: facts.meals.map((m) => ({ ...m, ...UNDONE })) }, FROM, NOW)).toEqual({ status: 'needMore' });
  });
});

it('the fake data is on the 13 days before today, with one meal, heartburn log and check-in each', () => {
  const { meals, reflux: logs, checkIns } = makeSeedPattern(new Date(2026, 11, 31, 9));
  expect([meals.length, logs.length, checkIns.length]).toEqual([13, 13, 13]);
  expect(meals[0].loggedAt).toEqual(new Date(2026, 11, 18, 13));
  for (const { loggedAt } of [...meals, ...logs, ...checkIns]) expect(loggedAt.getTime()).toBeLessThan(new Date(2026, 11, 31).getTime());
});
