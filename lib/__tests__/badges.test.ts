// Badges: what they count, when they're earned, and their words (Stage 10, FR-21 #25).
import { describe, expect, it } from '@jest/globals';

import { BADGES, badgeProgress, badgeSpoken, badgeStats, badgeStatus, newBadges, type BadgeStats } from '@/lib/badges';
import { makeT } from '@/lib/i18n/translate';
import { longestStreak } from '@/lib/streak';

const t = makeT('en');

const TODAY = '2027-06-15';
const none = { stools: 0, meals: 0, heartburn: 0, checkIns: 0, waterDays: 0 };
const zero: BadgeStats = { logs: 0, kinds: 0, streak: 0, xp: 0 };
const earned = (stats: Partial<BadgeStats>) =>
  badgeProgress({ ...zero, ...stats }).filter((b) => b.earned).map((b) => b.id);
const find = (id: string, stats: Partial<BadgeStats>) => badgeProgress({ ...zero, ...stats }).find((b) => b.id === id)!;

describe('longestStreak', () => {
  it.each<[string, string[], number]>([
    ['no logs', [], 0],
    ['one day, long ago', ['2027-01-01'], 1],
    ['a broken streak still counts', ['2027-06-15', '2027-06-03', '2027-06-02', '2027-06-01'], 3],
    ['the longer of two runs', ['2027-06-15', '2027-06-14', '2027-06-10', '2027-06-09', '2027-06-08'], 3],
    ['any order, with repeats', ['2027-06-02', '2027-06-03', '2027-06-01', '2027-06-02'], 3],
    ['a forgotten day joins two runs', ['2027-06-01', '2027-06-02', '2027-06-03', '2027-06-04', '2027-06-05'], 5],
    ['over New Year', ['2027-01-01', '2026-12-31', '2026-12-30'], 3],
    ['over a leap day', ['2024-03-01', '2024-02-29', '2024-02-28'], 3],
    ['flew west: the last log is on tomorrow\'s date here', ['2027-06-14', '2027-06-15', '2027-06-16'], 3],
    ['later than tomorrow (wrong clock) is left out', ['2027-06-15', '2027-06-16', '2027-06-17', '2027-06-18'], 2],
  ])('TC-FR21-01 %s', (_name, days, expected) => {
    expect(longestStreak(days, TODAY)).toBe(expected);
  });
});

describe('badgeStats', () => {
  it('TC-FR21-02 nothing logged is all zeros', () => {
    expect(badgeStats([], none, TODAY)).toEqual(zero);
  });

  it('TC-FR21-02 adds up the logs, the kinds, the longest streak and the XP', () => {
    const days = ['2027-06-15', '2027-06-11', '2027-06-10'];
    expect(badgeStats(days, { ...none, stools: 3, waterDays: 2 }, TODAY)).toEqual({ logs: 5, kinds: 2, streak: 2, xp: 50 });
  });
});

describe('badgeProgress', () => {
  // BVA: just under, on and just over each target.
  it.each<[string, Partial<BadgeStats>, string[]]>([
    ['nothing', {}, []],
    ['1 log', { logs: 1 }, ['first-log']],
    ['4 kinds', { kinds: 4 }, []],
    ['5 kinds', { kinds: 5 }, ['all-rounder']],
    ['2 days', { streak: 2 }, []],
    ['3 days', { streak: 3 }, ['streak-3']],
    ['6 days', { streak: 6 }, ['streak-3']],
    ['7 days', { streak: 7 }, ['streak-3', 'streak-7']],
    ['29 days', { streak: 29 }, ['streak-3', 'streak-7']],
    ['30 days', { streak: 30 }, ['streak-3', 'streak-7', 'streak-30']],
    ['90 XP', { xp: 90 }, []],
    ['100 XP', { xp: 100 }, ['xp-100']],
    ['490 XP', { xp: 490 }, ['xp-100']],
    ['500 XP', { xp: 500 }, ['xp-100', 'xp-500']],
    ['990 XP', { xp: 990 }, ['xp-100', 'xp-500']],
    ['1,010 XP', { xp: 1010 }, ['xp-100', 'xp-500', 'xp-1000']],
  ])('TC-FR21-03 %s', (_name, stats, ids) => {
    expect(earned(stats)).toEqual(ids);
  });

  it('TC-FR21-03 every badge is always listed, in order, each with its own id', () => {
    expect(badgeProgress(zero).map((b) => b.id)).toEqual(BADGES.map((b) => b.id));
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
  });
});

describe('newBadges', () => {
  const ids = (before: Partial<BadgeStats>, after: Partial<BadgeStats>) =>
    newBadges({ ...zero, ...before }, { ...zero, ...after }).map((b) => b.id);

  it('TC-FR21-04 the very first log earns First log', () => {
    expect(ids({}, { logs: 1, kinds: 1, streak: 1, xp: 10 })).toEqual(['first-log']);
  });
  it('TC-FR21-04 a badge earned before is not new again', () => {
    expect(ids({ logs: 1, xp: 100 }, { logs: 2, xp: 110 })).toEqual([]);
  });
  it('TC-FR21-04 one entry can earn two (a forgotten day that joins two streaks)', () => {
    expect(ids({ logs: 9, streak: 6, xp: 90 }, { logs: 10, streak: 10, xp: 100 })).toEqual(['streak-7', 'xp-100']);
  });
});

describe('the words', () => {
  it.each<[string, Partial<BadgeStats>, string]>([
    ['first-log', {}, 'Not earned yet'],
    ['all-rounder', { kinds: 2 }, '2 of 5 logged'],
    ['streak-7', { streak: 3 }, 'Best: 3 of 7 days'],
    ['xp-1000', { xp: 40 }, '40 of 1,000 XP'],
    ['xp-100', { xp: 120 }, 'Earned'],
  ])('TC-FR21-05 %s', (id, stats, text) => {
    expect(badgeStatus(t, find(id, stats))).toBe(text);
  });

  it('TC-FR21-05 TalkBack hears earned or locked, and how to earn it', () => {
    expect(badgeSpoken(t, find('streak-7', { streak: 3 }))).toBe('7-day streak, locked. Log 7 days in a row. Best: 3 of 7 days');
    expect(badgeSpoken(t, find('first-log', { logs: 1 }))).toBe('First log, earned. Log anything once');
  });
});
