// =============================================================================
// lib/insights/stoolChart.ts: the numbers behind the Insights chart (pure logic)
// -----------------------------------------------------------------------------
// Stage 11 (FR-15 #19). Turns stool logs into one ChartDay per day shown.
//
// The rules it keeps (docs/data-model.md):
// - A day gets an average for EACH kind of stool it had, never one for all of
//   them: a type 1 and a type 7 must not add up to a "healthy" 4.
// - "Nothing passed" is never in an average. It's its own mark (`tried`).
// - A day with no stool log is unknown, so it's in neither number of
//   "5 healthy days out of 6 logged".
// =============================================================================
import { zoneOf } from '@/lib/bristol';
import { dayLabel, monthTitle, type CalendarView } from '@/lib/calendar';
import type { T } from '@/lib/i18n/translate';
import type { BristolType } from '@/lib/stool';
import { RESULT_OF_ZONE, STOOL_RESULTS, type StoolResult } from '@/lib/stoolDays';

import { dayOf, isLive, type StoolFact } from './facts';

/** One dot: a kind of stool, and the average Bristol type of that kind on that day. */
export type ChartDot = { result: StoolResult; average: number };
/** `tried` = at least one "Nothing passed" that day, a sign of constipation. */
export type ChartDay = { day: string; dots: ChartDot[]; tried: boolean };

/**
 * One ChartDay for each of `days`, in the same order.
 * 1. Make an empty tally for every day on the chart, in a Map for O(1) lookups.
 * 2. Put each live stool in its local day's tally, under its kind.
 * 3. Average each kind that has any.
 * Time O(s + d) and space O(d), for s stools and d days.
 */
export function chartDays(stools: readonly StoolFact[], days: readonly string[]): ChartDay[] {
  type Tally = { tried: boolean } & Record<StoolResult, { sum: number; n: number }>;
  const tallies = new Map<string, Tally>();
  for (const day of days) {
    tallies.set(day, { tried: false, hard: { sum: 0, n: 0 }, healthy: { sum: 0, n: 0 }, loose: { sum: 0, n: 0 } });
  }
  for (const stool of stools) {
    const tally = tallies.get(dayOf(stool));
    if (!tally || !isLive(stool)) continue;
    if (!stool.passed || stool.bristolType === null) {
      tally.tried = true;
      continue;
    }
    const kind = tally[RESULT_OF_ZONE[zoneOf(stool.bristolType as BristolType)]];
    kind.sum += stool.bristolType;
    kind.n++;
  }
  return [...tallies].map(([day, tally]) => ({
    day,
    tried: tally.tried,
    dots: STOOL_RESULTS.filter((r) => tally[r].n > 0).map((r) => ({ result: r, average: tally[r].sum / tally[r].n })),
  }));
}

/** Any stool log at all, "Nothing passed" included. */
const isLogged = (d: ChartDay) => d.dots.length > 0 || d.tried;
/** Every stool that day was type 3 or 4, and nothing was "tried, nothing passed". */
const isHealthy = (d: ChartDay) => !d.tried && d.dots.length === 1 && d.dots[0].result === 'healthy';

/** How many days were healthy, out of the days with a stool log. O(d). */
export function healthyDays(days: readonly ChartDay[]): { healthy: number; logged: number } {
  return { healthy: days.filter(isHealthy).length, logged: days.filter(isLogged).length };
}

/** "5 healthy days out of 6 logged", or that there's nothing to count yet. O(d). */
export function healthyDaysText(t: T, days: readonly ChartDay[], view: CalendarView): string {
  const { healthy, logged } = healthyDays(days);
  if (logged === 0) return t(view === 'week' ? 'insights.noneWeek' : 'insights.noneMonth');
  return t('insights.healthyDays', { count: healthy, logged });
}

/**
 * Pairs of neighbouring days to join with a line: both have exactly one dot. A
 * line over an unlogged day would claim something we don't know, and with two
 * dots there's no telling which one it should go to. Gives the first day's index. O(d).
 */
export function joinedDays(days: readonly ChartDay[]): number[] {
  return days.flatMap((d, i) => (d.dots.length === 1 && days[i + 1]?.dots.length === 1 ? [i] : []));
}

/** An average to one decimal place, without a pointless ".0": 4, 3.5, 6.3. O(1). */
export const averageText = (average: number): string => String(Math.round(average * 10) / 10);

/** What TalkBack reads for one day: "Yesterday, hard stool, type 2, loose stool, average type 6.5". O(1). */
export function spokenChartDay(t: T, day: ChartDay, today: string): string {
  const parts = [dayLabel(t, day.day, today)];
  for (const { result, average } of day.dots) {
    parts.push(t(Number.isInteger(average) ? `spokenChart.${result}` : `spokenChart.average.${result}`, { type: averageText(average) }));
  }
  if (day.tried) parts.push(t('spokenStools.tried'));
  if (!isLogged(day)) parts.push(t(day.day > today ? 'spokenChart.toCome' : 'spokenChart.noStool'));
  return parts.join(', ');
}

/** A month is too many stops for TalkBack, so it's one sentence: how many days had each kind. O(d). */
export function spokenMonth(t: T, days: readonly ChartDay[]): string {
  const daysWith = (kind: StoolResult) => days.filter((d) => d.dots.some((dot) => dot.result === kind)).length;
  const counts = [
    ['spokenChart.daysHard', daysWith('hard')],
    ['spokenChart.daysHealthy', daysWith('healthy')],
    ['spokenChart.daysLoose', daysWith('loose')],
    ['spokenChart.daysTried', days.filter((d) => d.tried).length],
  ] as const;
  const parts = counts.filter(([, count]) => count > 0).map(([key, count]) => t(key, { count }));
  return t('spokenChart.month', { month: monthTitle(t, days[0].day), what: parts.join(', ') || t('spokenChart.monthNone') });
}
