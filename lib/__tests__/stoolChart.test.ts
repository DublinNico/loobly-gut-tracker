/**
 * @jest-environment node
 */
// The Insights chart's numbers (Stage 11, FR-15 #19).
import { describe, expect, it } from '@jest/globals';

import { monthDays, weekOf } from '@/lib/calendar';
import { makeT } from '@/lib/i18n/translate';
import type { StoolFact } from '@/lib/insights/facts';
import {
  averageText,
  chartDays,
  healthyDays,
  healthyDaysText,
  spokenChartDay,
  spokenMonth,
} from '@/lib/insights/stoolChart';
import { BAR_AREA, barHeight, barLayout, barNumber, keyFit, numbersStack, TRIED_BAR } from '@/lib/layout';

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
  ])('TC-FR15-01 type %i is one %s bar', (type, result) => {
    expect(one(stool(DAY, type))).toEqual({ day: DAY, tried: false, kinds: [{ result, average: type }] });
  });

  it('TC-FR15-01 averages each kind on its own: a 1 and a 7 never make a healthy 4', () => {
    expect(one(stool(DAY, 7), stool(DAY, 1)).kinds).toEqual([{ result: 'hard', average: 1 }, { result: 'loose', average: 7 }]);
    expect(one(stool(DAY, 3), stool(DAY, 4), stool(DAY, 4), stool(DAY, 6)).kinds).toEqual([
      { result: 'healthy', average: 11 / 3 },
      { result: 'loose', average: 6 },
    ]);
  });

  it('TC-FR15-02 "nothing passed" is a mark, never in the average', () => {
    expect(one(stool(DAY, null))).toEqual({ day: DAY, tried: true, kinds: [] });
    expect(one(stool(DAY, null), stool(DAY, 4))).toEqual({ day: DAY, tried: true, kinds: [{ result: 'healthy', average: 4 }] });
  });

  it('TC-FR15-02 leaves out undone entries and other days, and keeps the order of the days', () => {
    const days = chartDays([stool(DAY, 1, { deletedAt: 'x' }), stool(DAY, null, { deletedAt: 'x' }), stool('2026-12-27', 4)], WEEK);
    expect(days).toEqual(WEEK.map((day) => ({ day, tried: false, kinds: [] })));
  });

  it('TC-FR15-02 uses the local day (BVA: 23:59 and 00:00 in Dublin summer)', () => {
    const days = chartDays(
      [
        stool('', 3, { at: '2027-06-30T22:59:00.000Z', offsetMin: 60 }),
        stool('', 6, { at: '2027-06-30T23:00:00.000Z', offsetMin: 60 }),
      ],
      ['2027-06-30', '2027-07-01'],
    );
    expect(days.map((d) => d.kinds.map((k) => k.average))).toEqual([[3], [6]]);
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
    expect(healthyDaysText(t, days, 'week')).toBe('1 healthy day out of 4');
  });

  it('TC-FR15-03 says so when nothing is logged, and 0 and 2 are plural', () => {
    expect(healthyDaysText(t, chartDays([], WEEK), 'week')).toBe('No stools logged this week yet.');
    expect(healthyDaysText(t, chartDays([], WEEK), 'month')).toBe('No stools logged this month yet.');
    expect(healthyDaysText(t, chartDays([stool(DAY, 1)], WEEK), 'week')).toBe('0 healthy days out of 1');
    expect(healthyDaysText(t, chartDays([stool(WEEK[0], 3), stool(WEEK[1], 3)], WEEK), 'week')).toBe('2 healthy days out of 2');
  });
});

describe('In words', () => {
  it('TC-FR15-05 a day', () => {
    const say = (...stools: StoolFact[]) => spokenChartDay(t, one(...stools), '2026-12-31');
    expect(say(stool(DAY, 4))).toBe('Yesterday, healthy stool, type 4');
    expect(say(stool(DAY, 2), stool(DAY, 6), stool(DAY, 7), stool(DAY, null))).toBe(
      'Yesterday, constipated stool, type 2, loose stool, average type 6.5, tried, nothing passed',
    );
    expect(say()).toBe('Yesterday, no stool logged');
    expect(spokenChartDay(t, one(), DAY)).toBe('Today, no stool logged');
    expect(spokenChartDay(t, one(), '2026-12-29')).toBe('Wednesday 30 December, still to come');
  });

  it('TC-FR15-05 a month', () => {
    const december = monthDays(DAY);
    expect(spokenMonth(t, chartDays([], december))).toBe('Chart of December: no stools logged');
    expect(spokenMonth(t, chartDays([stool(DAY, 4), stool(WEEK[0], 4), stool(DAY, 1), stool(DAY, null)], december))).toBe(
      'Chart of December: 1 day with constipated stools, 2 days with healthy stools, 1 day with nothing passed',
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

describe('The size of things', () => {
  const sizes = [320, 360, 412].flatMap((screen) => [7, 28, 31].flatMap((count) => [1, 2, 3, 4].map((bars) => [screen, count, bars])));
  it.each(sizes)('TC-FR15-08 on a %idp screen, %i days with %i bars each: bars never touch and all fit', (screen, count, bars) => {
    const width = screen - 48;
    const { barWidth, barLeft } = barLayout(width, count);
    expect(barWidth(bars)).toBeGreaterThan(0.5);
    let end = 0;
    for (let i = 0; i < count; i++) {
      for (let j = 0; j < bars; j++) {
        expect(barLeft(i, j, bars)).toBeGreaterThanOrEqual(end + 0.99); // floating point
        end = barLeft(i, j, bars) + barWidth(bars);
      }
    }
    expect(end).toBeLessThanOrEqual(width);
  });

  it.each([360, 412].flatMap((screen) => [1, 1.15, 1.3, 1.5].map((scale) => [screen, scale])))(
    'TC-FR15-23 the three words of the key fit on one line on a %idp screen at font size x%d',
    (screen, scale) => {
      for (const words of [['Constipated', 'Healthy', 'Loose'], ['Iata', 'Sláintiúil', 'Scaoilte']]) expect(keyFit(words, screen - 48, scale)).not.toBeNull();
    },
  );

  it('TC-FR15-08 two kinds on one day keep their decimals on a 360dp phone', () => {
    const { barWidth } = barLayout(360 - 48, 7);
    for (const average of [1.5, 3.5, 6.5]) expect(barNumber(average, barWidth(2), barHeight(average), 1)!.text).toBe(String(average));
  });

  it('TC-FR15-21 the two numbers get a line each when a word would break', () => {
    const stack = (names: string[], scale: number) => numbersStack(names, ['Not logged', '7.2 hours'], 360 - 48, scale);
    expect(stack(['Heartburn', 'Average sleep'], 1)).toBe(false);
    expect(stack(['Daigh chroí', 'Meánchodladh'], 1)).toBe(false);
    expect(stack(['Daigh chroí', 'Meánchodladh'], 1.5)).toBe(true);
    expect(stack(['Heartburn', 'Average sleep'], 2)).toBe(true);
  });

  it('TC-FR15-23 the gaps shrink before the words do', () => {
    const words = ['Constipated', 'Healthy', 'Loose'];
    expect(keyFit(words, 364, 1)).toEqual({ variant: 'small', gap: 24 });
    expect(keyFit(words, 364, 1.5)).toEqual({ variant: 'small', gap: 12 });
    expect(keyFit(words, 312, 1.5)).toEqual({ variant: 'label', gap: 12 });
    expect(keyFit(words, 312, 2)).toBeNull();
  });

  it('TC-FR15-08 looser is taller, type 7 fills the chart, and "nothing passed" is far under type 1', () => {
    expect(barHeight(3.5)).toBeGreaterThan(barHeight(3));
    expect(barHeight(7)).toBe(BAR_AREA);
    expect(TRIED_BAR).toBeLessThan(barHeight(1) / 3);
  });

  it('TC-FR15-08 the number steps down, then rounds to a whole type, but never into another kind', () => {
    expect(barNumber(4, 36, 112, 1)).toEqual({ text: '4', variant: 'body', inside: true });
    expect(barNumber(3.5, 36, 98, 1)).toEqual({ text: '3.5', variant: 'body', inside: true });
    expect(barNumber(3.5, 27, 98, 1.3)).toMatchObject({ text: '3.5', variant: 'label' });
    expect(barNumber(3.5, 27, 98, 2)!.text).toBe('4');
    expect(barNumber(1.5, 27, 42, 2)!.text).toBe('2');
  });

  it('TC-FR15-08 a number too tall for its bar goes above it, and a very thin bar has none', () => {
    expect(barNumber(1, 36, 28, 1)!.inside).toBe(true);
    expect(barNumber(1, 36, 28, 1.3)!.inside).toBe(false);
    expect(barNumber(7, 36, 196, 2)!.inside).toBe(true); // the tallest never needs room above
    expect(barNumber(4, 5, 112, 1)).toBeNull();
  });
});
