// Pure logic: badges, the milestones for logging (Stage 10, FR-21 #25).
//
// Nothing is stored: badges are worked out from the live logs each time, like
// the streak and XP, so Undo and Delete take a badge back by themselves.
//
// Badges only reward LOGGING. None is for a "good" stool, for pooing more or for
// drinking more: that would be a health judgement, and the app never makes one.

import { longestStreak } from '@/lib/streak';
import { totalXp, type LogCounts } from '@/lib/xp';

/** What a badge counts: any log, the different kinds of log, days in a row, or XP. */
export type BadgeKind = 'logs' | 'kinds' | 'streak' | 'xp';

export type Badge = {
  id: string;
  name: string;
  /** How to earn it, in plain words. */
  how: string;
  kind: BadgeKind;
  /** Earned once the count reaches this. */
  target: number;
};

/** Stool, meal, heartburn, mood and water. */
const KINDS_OF_LOG = 5;

/** Every badge, in the order they're shown. */
export const BADGES: readonly Badge[] = [
  { id: 'first-log', name: 'First log', how: 'Log anything once', kind: 'logs', target: 1 },
  { id: 'all-rounder', name: 'All-rounder', how: 'Log a stool, meal, heartburn, mood and water', kind: 'kinds', target: KINDS_OF_LOG },
  { id: 'streak-3', name: '3-day streak', how: 'Log 3 days in a row', kind: 'streak', target: 3 },
  { id: 'streak-7', name: '7-day streak', how: 'Log 7 days in a row', kind: 'streak', target: 7 },
  { id: 'streak-30', name: '30-day streak', how: 'Log 30 days in a row', kind: 'streak', target: 30 },
  { id: 'xp-100', name: '100 XP', how: 'Earn 100 XP by logging', kind: 'xp', target: 100 },
  { id: 'xp-500', name: '500 XP', how: 'Earn 500 XP by logging', kind: 'xp', target: 500 },
  { id: 'xp-1000', name: '1,000 XP', how: 'Earn 1,000 XP by logging', kind: 'xp', target: 1000 },
];

/** The number each kind of badge is measured against. */
export type BadgeStats = Record<BadgeKind, number>;

/** A badge with how far the user has got. */
export type BadgeState = Badge & { value: number; earned: boolean };

/**
 * The four numbers, from the logged days and log counts (db: getProgress).
 * The streak is the LONGEST one ever, so missing a day never takes a badge away.
 * O(d) for d logged days.
 */
export function badgeStats(days: readonly string[], counts: LogCounts, today: string): BadgeStats {
  const perKind = Object.values(counts);
  return {
    logs: perKind.reduce((sum, n) => sum + n, 0),
    kinds: perKind.filter((n) => n > 0).length,
    streak: longestStreak(days, today),
    xp: totalXp(counts),
  };
}

/** Every badge, in order, with its progress. O(b) for b badges. */
export function badgeProgress(stats: BadgeStats): BadgeState[] {
  return BADGES.map((badge) => {
    const value = stats[badge.kind];
    return { ...badge, value, earned: value >= badge.target };
  });
}

/**
 * The badges one new entry earned: earned with it, but not without it. It can be
 * more than one, e.g. a forgotten day that joins two streaks. O(b).
 */
export function newBadges(before: BadgeStats, after: BadgeStats): Badge[] {
  return BADGES.filter(({ kind, target }) => before[kind] < target && after[kind] >= target);
}

/**
 * How far along a badge is: "Earned", "40 of 100 XP", "Best: 3 of 7 days".
 * A streak says "Best" because it's the longest one, not the one at the top of Today.
 */
export function badgeStatus({ kind, value, target, earned }: BadgeState): string {
  if (earned) return 'Earned';
  // Written out by hand: number formatting depends on the phone's language.
  const goal = target === 1000 ? '1,000' : String(target);
  switch (kind) {
    case 'logs':
      return 'Not earned yet';
    case 'kinds':
      return `${value} of ${goal} logged`;
    case 'streak':
      return `Best: ${value} of ${goal} days`;
    case 'xp':
      return `${value} of ${goal} XP`;
  }
}

/** What TalkBack reads for a badge, e.g. "7-day streak, locked. Log 7 days in a row. Best: 3 of 7 days". */
export function badgeSpoken(badge: BadgeState): string {
  return badge.earned
    ? `${badge.name}, earned. ${badge.how}`
    : `${badge.name}, locked. ${badge.how}. ${badgeStatus(badge)}`;
}
