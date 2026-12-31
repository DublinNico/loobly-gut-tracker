/**
 * @jest-environment node
 */
// Food-tag comparisons (EN-05): unlogged days, distinct stools, deleted rows,
// midnight, and "always compare with the meals/stools without the tag".
import { describe, expect, it } from '@jest/globals';

import type { MealFact, RefluxFact, StoolFact } from '@/lib/insights/facts';
import {
  heartburnTriggerStats,
  looseStoolTriggerStats,
  TRANSIT_WINDOWS,
  type TagComparison,
} from '@/lib/insights/triggers';

// --- tiny builders (all times UTC, offset 0 unless given) -------------------
let nextId = 0;
const id = () => `x${nextId++}`;
const meal = (at: string, tags: string[], extra: Partial<MealFact> = {}): MealFact => ({
  id: id(),
  at,
  offsetMin: 0,
  deletedAt: null,
  tags,
  ...extra,
});
const reflux = (at: string, severity: RefluxFact['severity'], extra: Partial<RefluxFact> = {}): RefluxFact => ({
  id: id(),
  at,
  offsetMin: 0,
  deletedAt: null,
  severity,
  ...extra,
});
const stool = (at: string, bristolType: number | null, extra: Partial<StoolFact> = {}): StoolFact => ({
  id: id(),
  at,
  offsetMin: 0,
  deletedAt: null,
  passed: bristolType !== null,
  bristolType,
  ...extra,
});
const byTag = (rows: TagComparison[], tag: string) => rows.find((r) => r.tag === tag);
const DELETED = { deletedAt: '2026-12-26T10:00:00.000Z' };

describe('heartburnTriggerStats', () => {
  it('TC-EN05-03 empty inputs give no rows', () => {
    expect(heartburnTriggerStats([], [])).toEqual([]);
  });

  it('TC-EN05-03 a meal on a day with NO heartburn log is left out, not counted as "no heartburn"', () => {
    const rows = heartburnTriggerStats([meal('2026-12-20T12:00:00.000Z', ['spicy'])], []);
    expect(rows).toEqual([]);
  });

  it('TC-EN05-03 a day with only "No heartburn" (severity 0) makes its meals count as no-hits', () => {
    const rows = heartburnTriggerStats(
      [meal('2026-12-20T12:00:00.000Z', ['spicy'])],
      [reflux('2026-12-20T21:00:00.000Z', 0)],
    );
    expect(byTag(rows, 'spicy')?.withTag).toEqual({ hits: 0, n: 1, rate: 0 });
  });

  it('counts an episode inside (meal, meal + 3h] as a hit, and the boundary minute', () => {
    const rows = heartburnTriggerStats(
      [
        meal('2026-12-20T12:00:00.000Z', ['spicy']), // episode at exactly +3h: hit
        meal('2026-12-21T12:00:00.000Z', ['spicy']), // episode at +3h01: no hit
        meal('2026-12-22T12:00:00.000Z', ['spicy']), // episode at the same minute: no hit
      ],
      [
        reflux('2026-12-20T15:00:00.000Z', 3),
        reflux('2026-12-21T15:01:00.000Z', 3),
        reflux('2026-12-22T12:00:00.000Z', 2),
      ],
    );
    expect(byTag(rows, 'spicy')?.withTag).toEqual({ hits: 1, n: 3, rate: 1 / 3 });
  });

  it('TC-EN05-01 a 22:00 meal whose window runs into an UNLOGGED next day is left out', () => {
    const rows = heartburnTriggerStats(
      [meal('2026-12-20T22:00:00.000Z', ['fried_fatty'])],
      [reflux('2026-12-20T09:00:00.000Z', 0)], // only the 20th is logged
    );
    expect(rows).toEqual([]);
  });

  it('TC-EN05-01 ...but counts it when the next day is logged too', () => {
    const rows = heartburnTriggerStats(
      [meal('2026-12-20T22:00:00.000Z', ['fried_fatty'])],
      [reflux('2026-12-20T09:00:00.000Z', 0), reflux('2026-12-21T09:00:00.000Z', 0)],
    );
    expect(byTag(rows, 'fried_fatty')?.withTag.n).toBe(1);
  });

  it('TC-EN05-01 ...and always counts it when an episode was found (that is a known yes)', () => {
    const rows = heartburnTriggerStats(
      [meal('2026-12-20T22:00:00.000Z', ['fried_fatty'])],
      [reflux('2026-12-21T00:30:00.000Z', 4)],
    );
    expect(byTag(rows, 'fried_fatty')?.withTag).toEqual({ hits: 1, n: 1, rate: 1 });
  });

  it('TC-EN05-01 uses the LOCAL day: at +60, a window ending 23:30 UTC ends 00:30 local the next day', () => {
    // 20:30 UTC + 60 = 21:30 local on the 20th; the window ends 23:30 UTC,
    // which is still the 20th in UTC but 00:30 local on the 21st. So only the
    // local rule needs the 21st logged: ignoring the offset would fail this.
    const m = meal('2026-12-20T20:30:00.000Z', ['spicy'], { offsetMin: 60 });
    const onlyThe20th = [reflux('2026-12-20T10:00:00.000Z', 0, { offsetMin: 60 })];
    expect(heartburnTriggerStats([m], onlyThe20th)).toEqual([]);
    const both = [...onlyThe20th, reflux('2026-12-21T10:00:00.000Z', 0, { offsetMin: 60 })];
    expect(byTag(heartburnTriggerStats([m], both), 'spicy')?.withTag.n).toBe(1);
  });

  it('TC-EN05-04 compares each tag with the meals WITHOUT it, with both sample sizes', () => {
    const day = (d: number) => `2026-12-${String(d).padStart(2, '0')}`;
    const meals: MealFact[] = [];
    const logs: RefluxFact[] = [];
    for (let d = 1; d <= 10; d++) {
      logs.push(reflux(`${day(d)}T08:00:00.000Z`, 0)); // every day logged
      meals.push(meal(`${day(d)}T12:00:00.000Z`, d <= 5 ? ['spicy'] : ['gluten']));
      if (d <= 4 || d === 6) logs.push(reflux(`${day(d)}T13:00:00.000Z`, 3)); // 4 of 5 spicy, 1 of 5 plain
    }
    const spicy = byTag(heartburnTriggerStats(meals, logs), 'spicy');
    expect(spicy).toEqual({
      tag: 'spicy',
      withTag: { hits: 4, n: 5, rate: 0.8 },
      withoutTag: { hits: 1, n: 5, rate: 0.2 },
      enoughData: true,
    });
  });

  it('TC-EN05-04 enoughData needs minN on BOTH sides (4 is not enough, 5 is)', () => {
    const meals = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) =>
      meal(`2026-12-0${d}T12:00:00.000Z`, d <= 4 ? ['spicy'] : ['gluten']),
    );
    const logs = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => reflux(`2026-12-0${d}T08:00:00.000Z`, 0));
    const rows = heartburnTriggerStats(meals, logs);
    expect(byTag(rows, 'spicy')?.withTag.n).toBe(4);
    expect(byTag(rows, 'spicy')?.enoughData).toBe(false);
    expect(byTag(rows, 'gluten')?.withTag.n).toBe(5);
    expect(byTag(rows, 'gluten')?.enoughData).toBe(false); // its other side has 4
    expect(heartburnTriggerStats(meals, logs, { minN: 4 }).every((r) => r.enoughData)).toBe(true);
  });

  it('a tag on every meal gives rate null on the "without" side (no data, not 0%)', () => {
    const rows = heartburnTriggerStats(
      [meal('2026-12-20T12:00:00.000Z', ['spicy'])],
      [reflux('2026-12-20T08:00:00.000Z', 0)],
    );
    expect(byTag(rows, 'spicy')?.withoutTag).toEqual({ hits: 0, n: 0, rate: null });
  });

  it('TC-EN05-05 deleted meals and deleted heartburn logs change nothing', () => {
    const base = {
      meals: [meal('2026-12-20T12:00:00.000Z', ['spicy'])],
      reflux: [reflux('2026-12-20T08:00:00.000Z', 0)],
    };
    const before = heartburnTriggerStats(base.meals, base.reflux);
    const after = heartburnTriggerStats(
      [...base.meals, meal('2026-12-20T18:00:00.000Z', ['spicy'], DELETED)],
      [
        ...base.reflux,
        reflux('2026-12-20T13:00:00.000Z', 5, DELETED), // an undone episode is not a hit
        reflux('2026-12-21T08:00:00.000Z', 0, DELETED), // an undone "No heartburn" doesn't log a day
      ],
    );
    expect(after).toEqual(before);
  });

  it('a tag listed twice on one meal counts the meal once', () => {
    const rows = heartburnTriggerStats(
      [meal('2026-12-20T12:00:00.000Z', ['spicy', 'spicy'])],
      [reflux('2026-12-20T08:00:00.000Z', 0)],
    );
    expect(byTag(rows, 'spicy')?.withTag.n).toBe(1);
  });

  it('a longer window can be passed in', () => {
    const rows = heartburnTriggerStats(
      [meal('2026-12-20T08:00:00.000Z', ['caffeine'])],
      [reflux('2026-12-20T12:00:00.000Z', 2)],
      { windowHours: 5 },
    );
    expect(byTag(rows, 'caffeine')?.withTag.hits).toBe(1);
  });
});

describe('meals with no tags are unknown, not "none of these" (#56)', () => {
  it('TC-EN05-11 heartburn: an untagged meal is left out of every "without" side', () => {
    const rows = heartburnTriggerStats(
      [meal('2026-12-20T12:00:00.000Z', ['spicy']), meal('2026-12-20T13:00:00.000Z', [])],
      [reflux('2026-12-20T20:00:00.000Z', 0)],
    );
    expect(byTag(rows, 'spicy')).toMatchObject({ withTag: { n: 1 }, withoutTag: { n: 0 } });
  });

  it('TC-EN05-11 "None of these" counts the meal as known (on every "without" side) but is never a tag row', () => {
    const rows = heartburnTriggerStats(
      [meal('2026-12-20T12:00:00.000Z', ['spicy']), meal('2026-12-20T13:00:00.000Z', ['none_of_these'])],
      [reflux('2026-12-20T20:00:00.000Z', 0)],
    );
    expect(byTag(rows, 'spicy')).toMatchObject({ withTag: { n: 1 }, withoutTag: { n: 1 } });
    expect(byTag(rows, 'none_of_these')).toBeUndefined();
  });

  it('TC-EN05-11 a meal with only "Large meal" (no food tag) is unknown too: never on a "without" side', () => {
    const rows = heartburnTriggerStats(
      [meal('2026-12-20T12:00:00.000Z', ['spicy']), meal('2026-12-20T13:00:00.000Z', ['large_meal'])],
      [reflux('2026-12-20T20:00:00.000Z', 0)],
    );
    expect(byTag(rows, 'spicy')).toMatchObject({ withTag: { n: 1 }, withoutTag: { n: 0 } });
  });

  it('TC-EN05-11 loose stools: a stool with only untagged or "Lay down"-only meals in its window is left out', () => {
    const rows = looseStoolTriggerStats(
      [meal('2026-12-20T08:00:00.000Z', []), meal('2026-12-20T09:00:00.000Z', ['lying_down_3h'])],
      [stool('2026-12-21T08:00:00.000Z', 7)],
    );
    expect(rows).toEqual([]);
  });
});

describe('looseStoolTriggerStats', () => {
  it('TC-EN05-03 empty inputs give no rows', () => {
    expect(looseStoolTriggerStats([], [])).toEqual([]);
  });

  it('TC-EN05-03 a stool with NO meals logged in its window is left out', () => {
    const rows = looseStoolTriggerStats(
      [meal('2026-12-20T12:00:00.000Z', ['dairy'])],
      [stool('2026-12-20T14:00:00.000Z', 7)], // only 2h after: outside 6-48h
    );
    expect(rows).toEqual([]);
  });

  it('TC-EN05-06 two stools after one meal are 2 stools', () => {
    const rows = looseStoolTriggerStats(
      [meal('2026-12-20T12:00:00.000Z', ['dairy'])],
      [stool('2026-12-21T08:00:00.000Z', 6), stool('2026-12-21T09:00:00.000Z', 4)],
    );
    expect(byTag(rows, 'dairy')?.withTag).toEqual({ hits: 1, n: 2, rate: 0.5 });
  });

  it('TC-EN05-06 one stool after two dairy meals counts ONCE', () => {
    const rows = looseStoolTriggerStats(
      [meal('2026-12-20T08:00:00.000Z', ['dairy']), meal('2026-12-20T12:00:00.000Z', ['dairy'])],
      [stool('2026-12-21T08:00:00.000Z', 7)],
    );
    expect(byTag(rows, 'dairy')?.withTag).toEqual({ hits: 1, n: 1, rate: 1 });
  });

  it('the same stool id passed twice still counts once', () => {
    const s = stool('2026-12-21T08:00:00.000Z', 7);
    const rows = looseStoolTriggerStats([meal('2026-12-20T12:00:00.000Z', ['dairy'])], [s, s]);
    expect(byTag(rows, 'dairy')?.withTag.n).toBe(1);
  });

  it('"Tried, nothing passed" is left out (not a bowel movement)', () => {
    const rows = looseStoolTriggerStats(
      [meal('2026-12-20T12:00:00.000Z', ['dairy'])],
      [stool('2026-12-21T08:00:00.000Z', null)],
    );
    expect(rows).toEqual([]);
  });

  it('the window edges (6h and 48h before) are inside; 5h59 and 48h01 are not', () => {
    const at = '2026-12-22T12:00:00.000Z';
    const inside = looseStoolTriggerStats(
      [meal('2026-12-22T06:00:00.000Z', ['alcohol']), meal('2026-12-20T12:00:00.000Z', ['beans_lentils'])],
      [stool(at, 6)],
    );
    expect(inside.map((r) => r.tag)).toEqual(['alcohol', 'beans_lentils']);
    const outside = looseStoolTriggerStats(
      [meal('2026-12-22T06:01:00.000Z', ['alcohol']), meal('2026-12-20T11:59:00.000Z', ['beans_lentils'])],
      [stool(at, 6)],
    );
    expect(outside).toEqual([]);
  });

  it('the slow window (12-72h) links a meal 3 days back that average (6-48h) misses', () => {
    const meals = [meal('2026-12-19T13:00:00.000Z', ['beans_lentils'])];
    const stools = [stool('2026-12-22T12:00:00.000Z', 2)];
    expect(looseStoolTriggerStats(meals, stools, TRANSIT_WINDOWS.average)).toEqual([]);
    expect(byTag(looseStoolTriggerStats(meals, stools, TRANSIT_WINDOWS.slow), 'beans_lentils')?.withTag.n).toBe(1);
  });

  it('TC-EN05-04 compares with stools WITHOUT the tag; 5 distinct stools a side is enough', () => {
    const meals: MealFact[] = [];
    const stools: StoolFact[] = [];
    // One meal every 3 days, a stool 20h later: each stool's 6-48h window
    // holds exactly one meal.
    const start = Date.parse('2026-10-01T12:00:00.000Z');
    for (let i = 0; i < 10; i++) {
      const mealMs = start + i * 3 * 86_400_000;
      meals.push(meal(new Date(mealMs).toISOString(), i < 5 ? ['dairy'] : ['high_fibre']));
      stools.push(stool(new Date(mealMs + 20 * 3_600_000).toISOString(), i < 3 || i === 5 ? 7 : 4));
    }
    const dairy = byTag(looseStoolTriggerStats(meals, stools), 'dairy');
    expect(dairy?.withTag).toEqual({ hits: 3, n: 5, rate: 0.6 });
    expect(dairy?.withoutTag).toEqual({ hits: 1, n: 5, rate: 0.2 });
    expect(dairy?.enoughData).toBe(true);
  });

  it('TC-EN05-05 deleted meals and deleted stools change nothing', () => {
    const meals = [meal('2026-12-20T12:00:00.000Z', ['dairy'])];
    const stools = [stool('2026-12-21T08:00:00.000Z', 4)];
    const before = looseStoolTriggerStats(meals, stools);
    const after = looseStoolTriggerStats(
      [...meals, meal('2026-12-20T13:00:00.000Z', ['spicy'], DELETED)],
      [...stools, stool('2026-12-21T09:00:00.000Z', 7, DELETED)],
    );
    expect(after).toEqual(before);
  });
});
