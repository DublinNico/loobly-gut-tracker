// Tests for lib/calendar.ts (Stage 9a, FR-29): boundary values at the ends of
// weeks, months and years, and both clock-change weekends.
import { describe, expect, it } from '@jest/globals';

import {
  canGoNext, dayLabel, monthGrid, periodLabel, shiftMonth, shiftPeriod, spokenDay, weekOf, type LogKind,
} from '@/lib/calendar';

describe('weekOf', () => {
  it.each([
    ['a Monday', '2026-12-28', '2026-12-28', '2027-01-03'],
    ['a Sunday', '2027-01-03', '2026-12-28', '2027-01-03'],
    ['New Year', '2026-12-31', '2026-12-28', '2027-01-03'],
    ['clocks forward (28 Mar 2027)', '2027-03-28', '2027-03-22', '2027-03-28'],
    ['clocks back (31 Oct 2027)', '2027-10-31', '2027-10-25', '2027-10-31'],
    ['before 2024', '2023-12-31', '2023-12-25', '2023-12-31'],
  ])('TC-FR29-01 %s: 7 different days, Monday to Sunday', (_name, day, first, last) => {
    const week = weekOf(day);
    expect([week[0], week[6]]).toEqual([first, last]);
    expect(new Set(week).size).toBe(7);
  });
});

describe('monthGrid', () => {
  it.each([
    ['4 weeks exactly', '2027-02-10', 28, '2027-02-01', '2027-02-28'],
    ['5 weeks', '2026-12-31', 35, '2026-11-30', '2027-01-03'],
    ['6 weeks', '2027-05-01', 42, '2027-04-26', '2027-06-06'],
    ['a leap February', '2028-02-29', 35, '2028-01-31', '2028-03-05'],
  ])('TC-FR29-01 %s', (_name, day, length, first, last) => {
    const grid = monthGrid(day);
    expect([grid.length, grid[0], grid[grid.length - 1]]).toEqual([length, first, last]);
    expect(new Set(grid).size).toBe(length);
  });
});

describe('moving', () => {
  it.each([
    ['2027-03-31', -1, '2027-02-28'],
    ['2028-03-31', -1, '2028-02-29'],
    ['2027-01-31', -1, '2026-12-31'],
    ['2026-12-31', 1, '2027-01-31'],
    ['2027-01-31', 1, '2027-02-28'],
  ] as const)('TC-FR29-01 %s by %s month is %s', (day, n, expected) => {
    expect(shiftMonth(day, n)).toBe(expected);
  });

  it('TC-FR29-01 never goes past today', () => {
    expect(shiftPeriod('week', '2026-12-25', 1, '2026-12-31')).toBe('2026-12-31');
    expect(shiftPeriod('month', '2026-11-30', 1, '2026-12-05')).toBe('2026-12-05');
    expect(shiftPeriod('week', '2026-12-31', -1, '2026-12-31')).toBe('2026-12-24');
  });

  it('TC-FR29-01 "next" stops once today is on screen', () => {
    expect(canGoNext('week', '2026-12-27', '2026-12-31')).toBe(true);
    expect(canGoNext('week', '2026-12-28', '2026-12-31')).toBe(false);
    expect(canGoNext('week', '2026-12-28', '2027-01-03')).toBe(false); // today is that Sunday
    expect(canGoNext('month', '2026-11-30', '2026-12-01')).toBe(true);
    expect(canGoNext('month', '2026-12-01', '2026-12-31')).toBe(false);
  });
});

describe('words', () => {
  it('TC-FR29-01 headings', () => {
    expect(periodLabel('week', '2026-12-31')).toBe('28 Dec to 3 Jan');
    expect(periodLabel('month', '2026-12-31')).toBe('December 2026');
    expect(dayLabel('2026-12-31', '2026-12-31')).toBe('Today');
    expect(dayLabel('2026-12-31', '2027-01-01')).toBe('Yesterday');
    expect(dayLabel('2026-12-28', '2026-12-31')).toBe('Monday 28 December');
    expect(dayLabel('2026-12-28', '2027-01-01')).toBe('Monday 28 December 2026');
  });

  it('TC-FR29-01 TalkBack hears the date and what was logged', () => {
    const kinds = new Set<LogKind>(['water', 'stool']);
    expect(spokenDay('2026-12-31', '2026-12-31', kinds)).toBe('Thursday 31 December, today, stool, water logged');
    expect(spokenDay('2026-12-30', '2026-12-31', new Set())).toBe('Wednesday 30 December, nothing logged');
    expect(spokenDay('2026-12-30', '2026-12-31', undefined)).toBe('Wednesday 30 December'); // not known
    expect(spokenDay('2027-01-01', '2026-12-31', new Set())).toBe('Friday 1 January 2027');
  });
});
