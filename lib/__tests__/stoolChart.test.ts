/**
 * @jest-environment node
 */
// The Insights chart's numbers (Stage 11, FR-15 #19).
import { describe, expect, it } from '@jest/globals';

import { monthDays, weekOf } from '@/lib/calendar';
import { makeT } from '@/lib/i18n/translate';
import type { StoolFact } from '@/lib/insights/facts';
import { daysSincePooDay } from '@/lib/insights/lastPoo';
import {
  averageText,
  chartDays,
  healthyDays,
  healthyDaysText,
  joinedDays,
  spokenChartDay,
  spokenMonth,
} from '@/lib/insights/stoolChart';
import { dotNumber, stoolChartLayout } from '@/lib/layout';

const t = makeT('en');

let n = 0;
/** A stool on `day` at midday; type null = "Nothing passed". */
const stool = (day: string, type: number | null, extra: Partial<StoolFact> = {}): StoolFact => ({
  id: `s${++n}`,
  at: `${day}T12:00:00.000Z`,
  offsetMin: 0,
  deletedAt: null,
  passed: type !== null,
  bristolType: type,
  ...extra,
});
const DAY = '2026-12-30';
const WEEK = weekOf(DAY); // Monday 28 December to Sunday 3 January
const one = (...stools: StoolFact[]) => chartDays(stools, [DAY])[0];

describe('chartDays', () => {
  it.each([
    [1, 'hard'], [2, 'hard'], [3, 'healthy'], [4, 'healthy'], [5, 'loose'], [6, 'loose'], [7, 'loose'],
  ])('TC-FR15-01 type %i is one %s dot', (type, result) => {
    expect(one(stool(DAY, type))).toEqual({ day: DAY, tried: false, dots: [{ result, average: type }] });
  });

  it('TC-FR15-01 averages each kind on its own: a 1 and a 7 never make a healthy 4', () => {
    expect(one(stool(DAY, 7), stool(DAY, 1)).dots).toEqual([{ result: 'hard', average: 1 }, { result: 'loose', average: 7 }]);
    expect(one(stool(DAY, 3), stool(DAY, 4), stool(DAY, 4), stool(DAY, 6)).dots).toEqual([
      { result: 'healthy', average: 11 / 3 },
      { result: 'loose', average: 6 },
    ]);
  });

  it('TC-FR15-02 "nothing passed" is a mark, never in the average', () => {
    expect(one(stool(DAY, null))).toEqual({ day: DAY, tried: true, dots: [] });
    expect(one(stool(DAY, null), stool(DAY, 4))).toEqual({ day: DAY, tried: true, dots: [{ result: 'healthy', average: 4 }] });
  });

  it('TC-FR15-02 leaves out undone entries and other days, and keeps the order of the days', () => {
    const days = chartDays([stool(DAY, 1, { deletedAt: 'x' }), stool(DAY, null, { deletedAt: 'x' }), stool('2026-12-27', 4)], WEEK);
    expect(days).toEqual(WEEK.map((day) => ({ day, tried: false, dots: [] })));
  });

  it('TC-FR15-02 uses the local day (BVA: 23:59 and 00:00 in Dublin summer)', () => {
    const days = chartDays(
      [
        stool('', 3, { at: '2027-06-30T22:59:00.000Z', offsetMin: 60 }),
        stool('', 6, { at: '2027-06-30T23:00:00.000Z', offsetMin: 60 }),
      ],
      ['2027-06-30', '2027-07-01'],
    );
    expect(days.map((d) => d.dots.map((dot) => dot.average))).toEqual([[3], [6]]);
  });
});

describe('healthyDays', () => {
  it('TC-FR15-03 counts days with only types 3 and 4, out of the days with a stool log', () => {
    const days = chartDays(
      [
        stool(WEEK[0], 3), stool(WEEK[0], 4), // healthy
        stool(WEEK[1], 4), stool(WEEK[1], 5), // also a soft one
        stool(WEEK[2], 4), stool(WEEK[2], null), // also tried, nothing passed
        stool(WEEK[3], null),
      ],
      WEEK,
    );
    expect(healthyDays(days)).toEqual({ healthy: 1, logged: 4 });
    expect(healthyDaysText(t, days, 'week')).toBe('1 healthy day out of 4 logged');
  });

  it('TC-FR15-03 says so when nothing is logged, and 0 and 2 are plural', () => {
    expect(healthyDaysText(t, chartDays([], WEEK), 'week')).toBe('No stools logged this week yet.');
    expect(healthyDaysText(t, chartDays([], WEEK), 'month')).toBe('No stools logged this month yet.');
    expect(healthyDaysText(t, chartDays([stool(DAY, 1)], WEEK), 'week')).toBe('0 healthy days out of 1 logged');
    expect(healthyDaysText(t, chartDays([stool(WEEK[0], 3), stool(WEEK[1], 3)], WEEK), 'week')).toBe('2 healthy days out of 2 logged');
  });
});

it('TC-FR15-04 lines join neighbouring days with one dot each, never across a gap or a mixed day', () => {
  const on = (...types: (number | null)[][]) =>
    joinedDays(chartDays(types.flatMap((day, i) => day.map((type) => stool(WEEK[i], type))), WEEK));
  expect(on([4], [3], [2])).toEqual([0, 1]);
  expect(on([4], [], [4])).toEqual([]);
  expect(on([4], [null], [4])).toEqual([]);
  expect(on([4], [1, 7], [4], [4])).toEqual([2]);
  expect(on([], [], [], [], [], [], [4])).toEqual([]); // the last day has no next one
});

describe('In words', () => {
  it('TC-FR15-05 a day', () => {
    const say = (...stools: StoolFact[]) => spokenChartDay(t, one(...stools), '2026-12-31');
    expect(say(stool(DAY, 4))).toBe('Yesterday, healthy stool, type 4');
    expect(say(stool(DAY, 2), stool(DAY, 6), stool(DAY, 7), stool(DAY, null))).toBe(
      'Yesterday, hard stool, type 2, loose stool, average type 6.5, tried, nothing passed',
    );
    expect(say()).toBe('Yesterday, no stool logged');
    expect(spokenChartDay(t, one(), DAY)).toBe('Today, no stool logged');
    expect(spokenChartDay(t, one(), '2026-12-29')).toBe('Wednesday 30 December, still to come');
  });

  it('TC-FR15-05 a month', () => {
    const december = monthDays(DAY);
    expect(spokenMonth(t, chartDays([], december))).toBe('Chart of December: no stools logged');
    expect(spokenMonth(t, chartDays([stool(DAY, 4), stool(WEEK[0], 4), stool(DAY, 1), stool(DAY, null)], december))).toBe(
      'Chart of December: 1 day with hard stools, 2 days with healthy stools, 1 day with nothing passed',
    );
  });

  it.each([[4, '4'], [3.5, '3.5'], [11 / 3, '3.7'], [3.96, '4']])('TC-FR15-05 %p reads %s', (average, text) => {
    expect(averageText(average)).toBe(text);
  });
});

it.each([['2027-02-10', 28], ['2028-02-29', 29], ['2027-04-30', 30], ['2026-12-01', 31]])(
  'TC-FR15-06 the month of %s has %i days, all its own',
  (day, length) => {
    const days = monthDays(day);
    expect(days).toHaveLength(length);
    expect(days[0]).toBe(`${day.slice(0, 7)}-01`);
    expect(days[length - 1]).toBe(`${day.slice(0, 7)}-${length}`);
  },
);

it('TC-FR15-07 days since the last poo, from its day: none, today, yesterday, and ahead after flying west', () => {
  expect([null, '2026-12-30', '2026-12-29', '2026-12-31'].map((d) => daysSincePooDay(d, DAY))).toEqual([null, 0, 1, 0]);
});

describe('The size of things', () => {
  const sizes = [320, 360, 412].flatMap((screen) => [7, 31].flatMap((count) => [1, 1.3, 2].map((scale) => [screen, count, scale])));
  it.each(sizes)('TC-FR15-08 on a %idp screen, %i days at font size x%d: dots never touch and all fit', (screen, count, scale) => {
    const width = screen - 48;
    const { dot, x, y, height } = stoolChartLayout(width, count, scale);
    expect(dot).toBeGreaterThanOrEqual(3);
    expect(x(1) - x(0)).toBeGreaterThan(dot);
    expect(y(1) - y(2)).toBeGreaterThan(dot); // two dots on one day
    expect(x(count - 1) + dot / 2).toBeLessThanOrEqual(width);
    expect(y(7) - dot / 2).toBeGreaterThanOrEqual(0);
    expect(y(0) + dot / 2).toBeLessThanOrEqual(height);
    // "Sláintiúil" (Healthy) is 4.39 font sizes wide in real Nunito 900, 12 dp: the days start clear of it.
    expect(x(0) - (x(1) - x(0)) / 2).toBeGreaterThanOrEqual((4.39 * 12 + 4) * scale);
  });

  it('TC-FR15-08 the number steps down, then rounds to a whole type, but never into another kind', () => {
    expect(dotNumber(4, 34, 1)).toEqual({ text: '4', variant: 'body' });
    expect(dotNumber(3.5, 34, 1)).toEqual({ text: '3.5', variant: 'body' });
    expect(dotNumber(3.5, 34, 1.3)).toEqual({ text: '3.5', variant: 'small' });
    expect(dotNumber(3.5, 27, 2).text).toBe('4');
    expect(dotNumber(1.5, 27, 2).text).toBe('2');
    expect(dotNumber(5, 5, 2)).toEqual({ text: '5', variant: 'label' });
  });
});
