// Pure logic: "X days since your last logged poo" (Insights, EN-05).
//
// "Logged" matters: we only know what the user logged, so the wording never
// claims more than that. Information only: no GP card for this (CLAUDE.md).
import type { T } from '@/lib/i18n/translate';
import { daysBetween } from '@/lib/localDay';

import { dayOf, isLive, type StoolFact } from './facts';

/**
 * Whole local days from the last real poo to `todayLocal` ('YYYY-MM-DD'):
 * today 0, any time yesterday (even 23:50) 1.
 * Only live entries with passed = 1: "Tried, nothing passed" isn't a poo.
 * null when there are none. Never negative (an entry "in the future" after
 * a time-zone change counts as today). Time O(s), space O(1).
 */
export function daysSinceLastLoggedPoo(stools: readonly StoolFact[], todayLocal: string): number | null {
  let latest: string | null = null;
  for (const s of stools) {
    if (!isLive(s) || !s.passed) continue;
    const day = dayOf(s);
    // 'YYYY-MM-DD' text sorts in date order, so > compares dates.
    if (latest === null || day > latest) latest = day;
  }
  return daysSincePooDay(latest, todayLocal);
}

/** The same from the day itself, when the database has already found it (getLastPooDay). O(1). */
export function daysSincePooDay(lastDay: string | null, todayLocal: string): number | null {
  return lastDay === null ? null : Math.max(0, daysBetween(lastDay, todayLocal));
}

/** The words for the Insights card. Full sentences, no judgement. */
export function lastPooCopy(t: T, days: number | null): string {
  if (days === null) return t('insights.lastPooNone');
  if (days === 0) return t('insights.lastPooToday');
  return t('insights.lastPoo', { count: days });
}
