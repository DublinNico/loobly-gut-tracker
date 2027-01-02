// =============================================================================
// lib/insights/averages.ts: the two numbers under the Insights chart (pure logic)
// -----------------------------------------------------------------------------
// Stage 11b (FR-15 #19). "Heartburn 2 days" and "Average sleep 7.2 hours" for the
// days on the chart. null = nothing logged, which is never the same as 0
// (docs/data-model.md, rule 2).
// =============================================================================
import { dayOf, isLive, type CheckInFact, type RefluxFact } from './facts';

/**
 * How many of `days` had heartburn (severity 1 to 5). Two episodes on one day are
 * one day. Only "No heartburn" logged: 0. Nothing logged: null. Time O(r + d),
 * space O(d), for r logs and d days.
 */
export function heartburnDays(reflux: readonly RefluxFact[], days: readonly string[]): number | null {
  const shown = new Set(days);
  const logs = reflux.filter((r) => isLive(r) && shown.has(dayOf(r)));
  if (logs.length === 0) return null;
  return new Set(logs.filter((r) => r.severity >= 1).map(dayOf)).size;
}

/**
 * The average of the sleep answers on `days`. An unanswered one is left out; 0
 * hours is an answer. None answered: null. Time O(c + d), space O(d).
 */
export function averageSleep(checkIns: readonly CheckInFact[], days: readonly string[]): number | null {
  const shown = new Set(days);
  let sum = 0;
  let n = 0;
  for (const checkIn of checkIns) {
    if (checkIn.sleepHours === null || !isLive(checkIn) || !shown.has(dayOf(checkIn))) continue;
    sum += checkIn.sleepHours;
    n++;
  }
  return n === 0 ? null : sum / n;
}
