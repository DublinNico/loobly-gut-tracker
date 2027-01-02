// Pure logic: the logging streak (Stage 8, FR-13 #17).
//
// A streak is how many local days in a row have at least one log. Nothing is
// stored: it's counted from the logged days each time, so Undo and Delete
// correct it by themselves.
//
// An unfinished day doesn't break it: with nothing logged yet TODAY, the count
// starts at yesterday, so the streak only drops to 0 once a whole day is missed.

import type { T } from '@/lib/i18n/translate';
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

/**
 * The longest run of logged days ever (Stage 10, badges). Days far after today
 * (a wrong phone clock) are left out, but one day ahead counts: after flying
 * west the phone's "today" can be the day before the last log, and a badge
 * already earned mustn't lock because of it.
 *
 * Counting starts only on a day with no logged day before it, so every day is
 * visited at most twice: O(d) time and space for d logged days.
 */
export function longestStreak(days: readonly string[], today: string): number {
  const latest = addDays(today, 1);
  // 'YYYY-MM-DD' sorts like a date, so plain <= compares them correctly.
  const logged = new Set(days.filter((day) => day <= latest));
  let longest = 0;
  for (const first of logged) {
    if (logged.has(addDays(first, -1))) continue; // in the middle of a run
    let length = 1;
    while (logged.has(addDays(first, length))) length += 1;
    longest = Math.max(longest, length);
  }
  return longest;
}

/** "1 day", "5 days". */
export function streakLabel(t: T, days: number): string {
  return t('streak.days', { count: days });
}
