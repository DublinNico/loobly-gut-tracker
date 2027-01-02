// Pure logic: does a food tag go with heartburn, or with loose stools? (EN-05)
//
// The three data-quality rules these functions exist to enforce:
// 1. Unlogged is not "no". A meal only counts as "no heartburn after it" if
//    the user logged heartburn (an episode OR "No heartburn") on every local
//    day its window touches. A stool only counts if at least one meal was
//    logged in its window. Otherwise we simply don't know, so it's left out.
// 2. Always compare. Each tag's rate sits beside the rate WITHOUT that tag,
//    with both sample sizes, so "70% after spicy" means something only when
//    the other meals are, say, 20%, not 65%.
// 3. Count each stool once. One stool after two spicy meals is one stool.
//
// Facts only, never advice: the UI shows these numbers from the user's own
// logs and says nothing about what they mean medically.
import { addDays, localDay } from '@/lib/localDay';
import { hasContentTag } from '@/lib/meal';

import { dayOf, isLive, msOf, type MealFact, type RefluxFact, type StoolFact } from './facts';

const MS_PER_HOUR = 3_600_000;

/** One side of a comparison: how many had the outcome, out of how many. */
export type SideStats = {
  hits: number;
  n: number;
  /** hits / n, or null when n = 0 (no data, not "0%"). */
  rate: number | null;
};

/** A tag's rate beside the rate without it. */
export type TagComparison = {
  tag: string;
  withTag: SideStats;
  withoutTag: SideStats;
  /** True when BOTH sides have at least minN, so the card may show it. */
  enoughData: boolean;
};

/** The default minimum sample size per side. */
export const MIN_SAMPLE = 5;

/** The heartburn window after a meal, in hours (matches "lying down within 3h"). */
export const HEARTBURN_WINDOW_HOURS = 3;

/**
 * How long after a meal a stool can be linked to it. The user picks one in
 * Settings; the default comes from the onboarding gut baseline (constipated
 * -> slow, otherwise average). See docs/data-model.md.
 */
export type TransitSpeed = 'fast' | 'average' | 'slow';
export const TRANSIT_WINDOWS: Record<TransitSpeed, { fromHours: number; toHours: number }> = {
  fast: { fromHours: 6, toHours: 36 },
  average: { fromHours: 6, toHours: 48 },
  slow: { fromHours: 12, toHours: 72 },
};

/** One thing being judged (a meal or a stool): its tags and whether it had the outcome. */
type Judged = { tags: ReadonlySet<string>; hit: boolean };

/**
 * For every tag seen, compares judged items WITH it against those WITHOUT it.
 * Sorted by tag name so the output is always in the same order.
 * Time O(t * j) for t tags and j items; space O(t).
 */
function compareTags(items: readonly Judged[], minN: number): TagComparison[] {
  const allTags = new Set<string>();
  for (const item of items) for (const tag of item.tags) allTags.add(tag);

  const side = (hits: number, n: number): SideStats => ({ hits, n, rate: n === 0 ? null : hits / n });
  const result: TagComparison[] = [];
  for (const tag of [...allTags].sort()) {
    let withHits = 0;
    let withN = 0;
    let withoutHits = 0;
    let withoutN = 0;
    for (const item of items) {
      if (item.tags.has(tag)) {
        withN++;
        if (item.hit) withHits++;
      } else {
        withoutN++;
        if (item.hit) withoutHits++;
      }
    }
    result.push({
      tag,
      withTag: side(withHits, withN),
      withoutTag: side(withoutHits, withoutN),
      enoughData: withN >= minN && withoutN >= minN,
    });
  }
  return result;
}

/** Index of the first value in the sorted `values` that is > `x` (binary search, O(log n)). */
function firstAfter(values: readonly number[], x: number): number {
  let lo = 0;
  let hi = values.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (values[mid] <= x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Index of the first value in the sorted `values` that is >= `x` (binary search, O(log n)). */
function firstAtOrAfter(values: readonly number[], x: number): number {
  let lo = 0;
  let hi = values.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (values[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** A meal's tags to compare: "None of these" (#56) means none, so it isn't one of them. */
function mealTagSet(meal: MealFact): Set<string> {
  const tags = new Set(meal.tags);
  tags.delete('none_of_these');
  return tags;
}

/**
 * Heartburn after meals, per food tag.
 *
 * Steps:
 * 1. Logged days = every local day with at least one live heartburn entry,
 *    INCLUDING "No heartburn" (severity 0). A Set, for O(1) lookups.
 * 2. Episodes = live entries with severity 1-5, sorted by time.
 * 3. For each live meal: a HIT if an episode falls in (meal, meal + window].
 *    No hit counts as "no heartburn" only if every local day the window
 *    touches is a logged day (a 22:00 meal's window runs into tomorrow).
 *    Otherwise the meal is unknown and left out.
 * 4. Compare tags (compareTags).
 * With `now` (in ms), a meal whose window isn't over yet is left out, hit or not:
 * the heartburn could still come.
 *
 * Time O((m + r) log r + m * k) for m meals, r heartburn logs, k tags per meal.
 */
export function heartburnTriggerStats(
  meals: readonly MealFact[],
  reflux: readonly RefluxFact[],
  opts: { windowHours?: number; minN?: number; now?: number } = {},
): TagComparison[] {
  const windowMs = (opts.windowHours ?? HEARTBURN_WINDOW_HOURS) * MS_PER_HOUR;
  const live = reflux.filter(isLive);
  const loggedDays = new Set(live.map(dayOf));
  const episodes = live
    .filter((r) => r.severity >= 1)
    .map(msOf)
    .sort((a, b) => a - b);

  const judged: Judged[] = [];
  // A meal with no food/drink tag (none at all, or only "Large meal" / "Lay
  // down") is unknown (#56): left out. "None of these" counts (a known
  // answer) but isn't a tag to compare (mealTagSet drops it).
  for (const meal of meals.filter((m) => isLive(m) && hasContentTag(m.tags))) {
    const start = msOf(meal);
    const end = start + windowMs;
    if (opts.now !== undefined && end > opts.now) continue; // too soon to know
    const i = firstAfter(episodes, start); // first episode strictly after the meal
    const hit = i < episodes.length && episodes[i] <= end;

    if (!hit) {
      // Every local day from the meal's day to the window end's day must be logged.
      const lastDay = localDay(new Date(end).toISOString(), meal.offsetMin);
      let allLogged = true;
      for (let day = dayOf(meal); day <= lastDay; day = addDays(day, 1)) {
        if (!loggedDays.has(day)) {
          allLogged = false;
          break;
        }
      }
      if (!allLogged) continue; // unknown: left out, not "no heartburn"
    }
    judged.push({ tags: mealTagSet(meal), hit });
  }
  return compareTags(judged, opts.minN ?? MIN_SAMPLE);
}

/**
 * Loose stools (Bristol 6-7) after meals, per food tag.
 *
 * Steps:
 * 1. Stools = live, passed = 1 only ("Tried, nothing passed" isn't a bowel
 *    movement), each id once.
 * 2. Meals = live, sorted by time.
 * 3. For each stool, the meals in [stool - toHours, stool - fromHours]
 *    (found by binary search). No meals there -> left out: "no tag" would
 *    really mean "didn't log". Otherwise its tags = all those meals' tags,
 *    as a Set, so the stool counts ONCE however many meals had the tag.
 * 4. Hit = Bristol 6 or 7. Compare tags (compareTags).
 *
 * Time O(m log m + s log m + s * w * k) for s stools and w meals per window.
 */
export function looseStoolTriggerStats(
  meals: readonly MealFact[],
  stools: readonly StoolFact[],
  opts: { fromHours?: number; toHours?: number; minN?: number } = {},
): TagComparison[] {
  const fromMs = (opts.fromHours ?? TRANSIT_WINDOWS.average.fromHours) * MS_PER_HOUR;
  const toMs = (opts.toHours ?? TRANSIT_WINDOWS.average.toHours) * MS_PER_HOUR;

  // Meals with no food/drink tag tell us nothing about the food (#56): as if not logged.
  const liveMeals = meals.filter((m) => isLive(m) && hasContentTag(m.tags)).sort((a, b) => msOf(a) - msOf(b));
  const mealMs = liveMeals.map(msOf);

  const seen = new Set<string>(); // stool ids already counted
  const judged: Judged[] = [];
  for (const stool of stools) {
    if (!isLive(stool) || !stool.passed || seen.has(stool.id)) continue;
    seen.add(stool.id);

    const at = msOf(stool);
    const tags = new Set<string>();
    let mealsInWindow = 0;
    for (let i = firstAtOrAfter(mealMs, at - toMs); i < liveMeals.length && mealMs[i] <= at - fromMs; i++) {
      mealsInWindow++;
      for (const tag of mealTagSet(liveMeals[i])) tags.add(tag);
    }
    if (mealsInWindow === 0) continue; // nothing logged to compare: left out

    judged.push({ tags, hit: stool.bristolType === 6 || stool.bristolType === 7 });
  }
  return compareTags(judged, opts.minN ?? MIN_SAMPLE);
}
