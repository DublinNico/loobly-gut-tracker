// Pure logic: the logging streak (Stage 8, FR-13 #17).
//
// A streak is how many local days in a row have at least one log. Nothing is
// stored: it's counted from the logged days each time, so Undo and Delete
// correct it by themselves.
//
// An unfinished day doesn't break it: with nothing logged yet TODAY, the count
// starts at yesterday, so the streak only drops to 0 once a whole day is missed.

import { addDays } from '@/lib/localDay';

/**
 * Days in a row up to `today`, or up to yesterday if today has no log yet.
 * `days` are the logged local days ('YYYY-MM-DD'), in any order. Days after
 * today (a wrong phone clock) are never reached, so they don't count.
 *
 * A Set answers "was this day logged?" in O(1), so this is O(d) time and
 * space for d logged days.
 */
export function currentStreak(days: readonly string[], today: string): number {
  const logged = new Set(days);
  let day = logged.has(today) ? today : addDays(today, -1);
  let streak = 0;
  // Step back one calendar day at a time until the first gap.
  while (logged.has(day)) {
    streak += 1;
    day = addDays(day, -1);
  }
  return streak;
}

/** "1 day", "5 days". */
export function streakLabel(days: number): string {
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}
