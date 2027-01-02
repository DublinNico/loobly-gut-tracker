// =============================================================================
// lib/insights/pattern.ts: the one pattern Gus shows on Insights (pure logic)
// -----------------------------------------------------------------------------
// Stage 11b (part of FR-16 #20). The comparing and its rules are in triggers.ts:
// unlogged isn't "no", each stool counts once, and a food is always set beside
// the meals or stools without it, at least 5 on each side. This file only picks
// which comparison is worth showing. Facts, never advice.
// =============================================================================
import { addDays } from '@/lib/localDay';
import { hasContentTag, isMealTag, type MealTag } from '@/lib/meal';

import { dayOf, type MealFact, type RefluxFact, type StoolFact } from './facts';
import { heartburnTriggerStats, looseStoolTriggerStats, TRANSIT_WINDOWS, type SideStats } from './triggers';

/** How far back Gus looks, today included. */
export const PATTERN_DAYS = 90;
/** How much more often it must come with the food than without: 20 in 100. */
export const MIN_GAP = 0.2;

/** What came more often with a food: heartburn, or a type 6 or 7 stool. */
export type Pattern = { outcome: 'heartburn' | 'loose'; tag: MealTag; withTag: SideStats; withoutTag: SideStats };
/** `needMore` = no food has enough logs on both sides yet; `none` = compared, and nothing stands out. */
export type PatternResult = { status: 'needMore' } | { status: 'none' } | { status: 'found'; pattern: Pattern };

/**
 * 1. Compare every food, for heartburn and for loose stools (triggers.ts). "Large
 *    meal" and "Lay down" aren't foods, but they are known to go with heartburn, so
 *    they count there and never for loose stools. A meal eaten in the last 3 hours
 *    waits: its heartburn could still come.
 * 2. Keep the foods with enough logs on both sides. None: needMore.
 * 3. The gap = the rate with the food less the rate without. Take the widest; if
 *    two are equal, the one with more logs behind it.
 * 4. Under MIN_GAP it could easily be nothing, so say none.
 * `from` is the first day read. The first two days' stools are left out: the meals
 * before them weren't read, so they'd look like meals without the food.
 * Time as in triggers.ts, plus O(t) for t tags.
 */
export function bestPattern(
  facts: { meals: readonly MealFact[]; reflux: readonly RefluxFact[]; stools: readonly StoolFact[] },
  from: string,
  now: Date,
): PatternResult {
  const firstStoolDay = addDays(from, TRANSIT_WINDOWS.average.toHours / 24);
  const stools = facts.stools.filter((s) => dayOf(s) >= firstStoolDay);
  const compared = [
    ...heartburnTriggerStats(facts.meals, facts.reflux, { now: now.getTime() }).map((c) => ({ ...c, outcome: 'heartburn' as const })),
    ...looseStoolTriggerStats(facts.meals, stools)
      .filter((c) => hasContentTag([c.tag]))
      .map((c) => ({ ...c, outcome: 'loose' as const })),
  ];
  let best: { pattern: Pattern; gap: number } | null = null;
  for (const { outcome, tag, withTag, withoutTag, enoughData } of compared) {
    if (!enoughData || !isMealTag(tag)) continue;
    // In whole hits, so that 3 of 5 against 2 of 5 is exactly 0.2, not 0.19999.
    const gap = (withTag.hits * withoutTag.n - withoutTag.hits * withTag.n) / (withTag.n * withoutTag.n);
    if (!best || gap > best.gap || (gap === best.gap && withTag.n > best.pattern.withTag.n)) {
      best = { pattern: { outcome, tag, withTag, withoutTag }, gap };
    }
  }
  if (!best) return { status: 'needMore' };
  return best.gap >= MIN_GAP ? { status: 'found', pattern: best.pattern } : { status: 'none' };
}
