// Check-in rules (Stage 7b, FR-04 #8).
import { describe, expect, it } from '@jest/globals';

import {
  checkInFormOf,
  checkInSavedCopy,
  cheersFor,
  EMPTY_CHECK_IN,
  isMovement,
  isOneToFive,
  MOODS,
  sameCheckInForm,
  sleepText,
  stepSleep,
  stressLabel,
  toNewCheckIn,
  type CheckInForm,
  STRESS_LEVELS,
} from '@/lib/checkIn';
import { makeT } from '@/lib/i18n/translate';

const t = makeT('en');

const NOW = new Date('2027-01-02T10:00:00.000Z');
const FULL: CheckInForm = { mood: 4, stress: 2, sleepHours: 7.5, movement: 'walk' };

describe('sleep', () => {
  it.each([
    [0, -1, 0],
    [0.5, -1, 0],
    [0, 1, 0.5],
    [7, 1, 7.5],
    [23.5, 1, 24],
    [24, 1, 24],
    [24, -1, 23.5],
  ] as const)('TC-FR04-03 from %p, step %p gives %p (0 to 24, half hours)', (from, step, to) => {
    expect(stepSleep(from, step)).toBe(to);
  });

  it('TC-FR04-03 not answered: the first tap on either button starts at 7', () => {
    expect(stepSleep(null, 1)).toBe(7);
    expect(stepSleep(null, -1)).toBe(7);
  });

  it('TC-FR04-03 "–" is not answered; 0 is an answer', () => {
    expect([sleepText(t, null), sleepText(t, 0), sleepText(t, 7.5)]).toEqual(['–', '0 h', '7.5 h']);
  });
});

describe('the form', () => {
  it('TC-FR04-01 can only be saved with a mood, whatever else is filled in', () => {
    expect(toNewCheckIn({ ...FULL, mood: null }, NOW)).toBeNull();
    expect(toNewCheckIn(EMPTY_CHECK_IN, NOW)).toBeNull();
    expect(toNewCheckIn(FULL, NOW)).toEqual({ ...FULL, loggedAt: NOW });
  });

  it('TC-FR04-01 skipped questions stay null (never 0 or "none")', () => {
    expect(toNewCheckIn({ ...EMPTY_CHECK_IN, mood: 1 }, NOW)).toEqual({
      loggedAt: NOW,
      mood: 1,
      stress: null,
      sleepHours: null,
      movement: null,
    });
  });

  it.each([
    ['mood', { mood: 5 }],
    ['stress', { stress: null }],
    ['sleep', { sleepHours: 0 }],
    ['movement', { movement: 'none' }],
  ] as const)('TC-FR04-04 notices a changed %s', (_name, part) => {
    expect(sameCheckInForm(FULL, { ...FULL, ...part })).toBe(false);
  });

  it('TC-FR04-04 the same answers count as unchanged; 0 hours is not "not answered"', () => {
    expect(sameCheckInForm(FULL, checkInFormOf({ ...FULL }))).toBe(true);
    expect(sameCheckInForm({ ...FULL, sleepHours: 0 }, { ...FULL, sleepHours: null })).toBe(false);
  });
});

describe('words and guards', () => {
  it('TC-FR04-05 Gus cheers for Okay or better only', () => {
    expect(MOODS.filter(cheersFor)).toEqual([3, 4, 5]);
    expect(checkInSavedCopy(t, 2).message).toMatch(/^Sorry/);
    expect(checkInSavedCopy(t, 3).message).not.toMatch(/^Sorry/);
  });

  it('TC-FR04-01 every stress level has a word', () => {
    expect(STRESS_LEVELS.map((stress) => stressLabel(t, stress))).toEqual(['1 of 5, Chilled', '2 of 5, A little', '3 of 5, Some', '4 of 5, A lot', '5 of 5, Very stressed']);
  });

  it('refuses values that are not ours', () => {
    expect([0, 1, 5, 6, 2.5, null].map(isOneToFive)).toEqual([false, true, true, false, false, false]);
    expect(['none', 'run', null].map(isMovement)).toEqual([true, false, false]);
  });
});
