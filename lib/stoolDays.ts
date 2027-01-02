// =============================================================================
// lib/stoolDays.ts: what a day's stools were like, for History (pure logic)
// -----------------------------------------------------------------------------
// A day can have more than one kind, so it gets a SET of results, never an
// average: a hard and a loose stool must not add up to "healthy".
// =============================================================================
import { zoneOf, type Zone } from '@/lib/bristol';
import type { T, TextKey } from '@/lib/i18n/translate';
import type { BristolType } from '@/lib/stool';

/** In the order they're drawn, and read out. */
export const STOOL_RESULTS = ['hard', 'healthy', 'loose'] as const;
export type StoolResult = (typeof STOOL_RESULTS)[number];

/** `results` can be empty while `tried` is true: a "Nothing passed" log only. */
export type StoolDay = { results: ReadonlySet<StoolResult>; tried: boolean };
/** No entry for a day = no stool log on it. */
export type StoolDays = ReadonlyMap<string, StoolDay>;

/** Soft counts with loose, as on every other screen. */
export const RESULT_OF_ZONE: Record<Zone, StoolResult> = { constipated: 'hard', healthy: 'healthy', soft: 'loose', diarrhoea: 'loose' };

/**
 * Groups rows (a day and a type; null = nothing passed) by day. O(n) for n rows:
 * the query returns each day and type at most once.
 */
export function stoolDaysOf(rows: readonly { day: string; type: BristolType | null }[]): StoolDays {
  const days = new Map<string, { results: Set<StoolResult>; tried: boolean }>();
  for (const { day, type } of rows) {
    const found = days.get(day) ?? { results: new Set<StoolResult>(), tried: false };
    if (type === null) found.tried = true;
    else found.results.add(RESULT_OF_ZONE[zoneOf(type)]);
    days.set(day, found);
  }
  return days;
}

/** The day's results in drawing order. O(1). */
export function resultsInOrder(day: StoolDay | undefined): StoolResult[] {
  return STOOL_RESULTS.filter((r) => day?.results.has(r));
}

/** "healthy stool", "hard and loose stools", "tried, nothing passed", or null for no stool log. O(1). */
export function spokenStools(t: T, day: StoolDay | undefined): string | null {
  const results = resultsInOrder(day);
  const tried = day?.tried ? t('spokenStools.tried') : null;
  if (results.length === 0) return tried;
  // One whole text for each mix, e.g. 'hard_loose': Irish changes the words, not just their order.
  const stools = t(`spokenStools.${results.join('_')}` as TextKey);
  return tried ? `${stools}, ${tried}` : stools;
}
