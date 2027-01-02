// The logging streak (Stage 8, FR-13 #17).
import { describe, expect, it } from '@jest/globals';

import { makeT } from '@/lib/i18n/translate';
import { currentStreak, streakLabel } from '@/lib/streak';

describe('currentStreak', () => {
  it.each<[string, string[], string, number]>([
    ['no logs', [], '2027-06-15', 0],
    ['today only', ['2027-06-15'], '2027-06-15', 1],
    ['yesterday only: today is not over yet', ['2027-06-14'], '2027-06-15', 1],
    ['the day before yesterday: a whole day was missed', ['2027-06-13'], '2027-06-15', 0],
    ['5 in a row', ['2027-06-15', '2027-06-14', '2027-06-13', '2027-06-12', '2027-06-11'], '2027-06-15', 5],
    ['missed yesterday, logged today', ['2027-06-15', '2027-06-13', '2027-06-12'], '2027-06-15', 1],
    ['any order, with repeats', ['2027-06-14', '2027-06-15', '2027-06-14'], '2027-06-15', 2],
    ['a day after today (wrong clock) is ignored', ['2027-06-16', '2027-06-15'], '2027-06-15', 1],
    ['only a day after today', ['2027-06-16'], '2027-06-15', 0],
    ['over New Year', ['2027-01-01', '2026-12-31', '2026-12-30'], '2027-01-01', 3],
    ['over a leap day', ['2028-03-01', '2028-02-29', '2028-02-28'], '2028-03-01', 3],
    ['clocks forward (28 March 2027)', ['2027-03-29', '2027-03-28', '2027-03-27'], '2027-03-29', 3],
    ['clocks back (31 October 2027)', ['2027-11-01', '2027-10-31', '2027-10-30'], '2027-11-01', 3],
  ])('TC-FR13-02 %s', (_name, days, today, expected) => {
    expect(currentStreak(days, today)).toBe(expected);
  });

  it('TC-FR13-02 the label: 0 days, 1 day, 2 days', () => {
    expect([0, 1, 2].map((n) => streakLabel(makeT('en'), n))).toEqual(['0 days', '1 day', '2 days']);
  });
});
