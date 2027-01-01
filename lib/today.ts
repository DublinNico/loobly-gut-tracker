// Pure logic for the Today screen (Stage 4): which entries belong to "today",
// and how a timeline row reads. No React, no database.
import { MOOD_LABEL, sleepText, type CheckInForm, type Mood } from '@/lib/checkIn';
import { bristolInfo, ZONE_LABEL } from '@/lib/bristol';
import { localDay, MAX_UTC_OFFSET_MIN, MIN_UTC_OFFSET_MIN, offsetMinutesAt } from '@/lib/localDay';
import { MEAL_TYPE_LABEL, mealTagShortLabel, type MealTag, type MealType } from '@/lib/meal';
import { refluxTagLabel, severityText, type RefluxTag, type Severity } from '@/lib/reflux';
import { SYMPTOM_LABEL, type BristolType, type StoolSymptoms } from '@/lib/stool';
import { DEFAULT_WATER_GOAL_ML, formatWater } from '@/lib/water';

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

/** One local day, plus a UTC range that surely contains all its entries. */
export type DayRange = {
  /** The local day 'YYYY-MM-DD'. */
  day: string;
  /** Start of the UTC search range (inclusive). */
  fromIso: string;
  /** End of the UTC search range (exclusive). */
  toIso: string;
};

/**
 * Today on this phone, and the UTC range to search.
 *
 * An entry is on local day D if (UTC time + its offset) falls on D. Offsets
 * go from -12h to +14h, so its UTC time is between D 00:00 minus 14h and
 * D+1 00:00 plus 12h. Searching that range first lets SQLite use its index;
 * the exact local-day check then keeps only day D. O(1).
 */
export function dayRange(now: Date): DayRange {
  return dayRangeFor(localDay(now.toISOString(), offsetMinutesAt(now)));
}

/** The same for any local day, e.g. one picked in History. O(1). */
export function dayRangeFor(day: string): DayRange {
  const midnight = Date.parse(`${day}T00:00:00Z`);
  return {
    day,
    fromIso: new Date(midnight - MAX_UTC_OFFSET_MIN * MS_PER_MINUTE).toISOString(),
    toIso: new Date(midnight + MS_PER_DAY - MIN_UTC_OFFSET_MIN * MS_PER_MINUTE).toISOString(),
  };
}

/** The local clock time of an entry, 24-hour, e.g. '09:30'. O(1). */
export function timeLabel(utcIso: string, offsetMin: number | null): string {
  return new Date(Date.parse(utcIso) + (offsetMin ?? 0) * MS_PER_MINUTE).toISOString().slice(11, 16);
}

/** What a timeline row says: a title and the ticked symptoms. */
export type EntryText = { title: string; detail: string | null };

/** The words for one stool entry on the timeline. O(1). */
export function entryText(entry: {
  passed: boolean;
  bristolType: BristolType | null;
  symptoms: StoolSymptoms;
}): EntryText {
  let title = 'Tried, nothing passed';
  if (entry.passed && entry.bristolType !== null) {
    const { label, zone } = bristolInfo(entry.bristolType);
    title = `Type ${entry.bristolType}: ${label} · ${ZONE_LABEL[zone]}`;
  }
  const ticked = (Object.keys(SYMPTOM_LABEL) as (keyof StoolSymptoms)[])
    .filter((k) => entry.symptoms[k])
    .map((k) => SYMPTOM_LABEL[k]);
  return { title, detail: ticked.length > 0 ? ticked.join(', ') : null };
}

/** The words for one meal on the timeline: type as title; tags, then the description. O(k). */
export function mealEntryText(meal: { mealType: MealType; tags: readonly MealTag[]; description: string | null }): EntryText {
  const parts = [meal.tags.map(mealTagShortLabel).join(', '), meal.description ?? ''].filter((p) => p !== '');
  return { title: MEAL_TYPE_LABEL[meal.mealType], detail: parts.length > 0 ? parts.join(' · ') : null };
}

/** The words for one heartburn entry: "Heartburn 3 · Uncomfortable" or "No heartburn"; tags as the detail. O(k). */
export function refluxEntryText(entry: { severity: Severity; tags: readonly RefluxTag[] }): EntryText {
  if (entry.severity === 0) return { title: 'No heartburn', detail: null };
  return {
    title: `Heartburn ${severityText(entry.severity)}`,
    detail: entry.tags.length > 0 ? entry.tags.map(refluxTagLabel).join(', ') : null,
  };
}

/** The words for a check-in: "Mood: Good"; only the answered questions as the detail. O(1). */
export function checkInEntryText(entry: CheckInForm & { mood: Mood }): EntryText {
  const parts: string[] = [];
  if (entry.stress !== null) parts.push(`Stress ${entry.stress} of 5`);
  if (entry.sleepHours !== null) parts.push(`Slept ${sleepText(entry.sleepHours)}`);
  if (entry.movement !== null) {
    parts.push({ none: 'No walk or workout', walk: 'Walk', workout: 'Workout' }[entry.movement]);
  }
  return { title: `Mood: ${MOOD_LABEL[entry.mood]}`, detail: parts.length > 0 ? parts.join(' · ') : null };
}

/**
 * Gus's line on Today: a full sentence from the user's own logs only.
 * `count` = timeline entries (stools, meals, heartburn, check-in); `waterMl` = today's
 * water, which isn't in the timeline but still means something was logged.
 */
export function todayGreeting(count: number, waterMl = 0): string {
  if (count === 0 && waterMl > 0) return 'Only water so far today. Log a stool, a meal, heartburn or your mood when you can.';
  if (count === 0) return "Nothing logged yet today. Log a stool, a meal, heartburn or your mood to get started.";
  if (count === 1) return "You've logged 1 entry today. Nice work keeping track.";
  return `You've logged ${count} entries today. Nice work keeping track.`;
}

// ---- Daily goals (Today's "Daily goals" card) ---------------------------------
// The wireframe's four goals. Targets are fixed for now (FR-13 personalises
// them from onboarding later). Numbers come only from the user's own logs.

/** One goal row, ready to draw. `value` null = couldn't be read (shows "–"). */
export type GoalRow = {
  key: 'stool' | 'meals' | 'water' | 'mood';
  label: string;
  value: number | null;
  max: number;
  /** What the row shows on the right, e.g. "2/3" or "1.2 L / 2 L". */
  shown: string;
  done: boolean;
};

export const MEALS_GOAL = 3;
/** The default water goal (the user can pick their own: lib/water.ts). */
export const WATER_GOAL_ML = DEFAULT_WATER_GOAL_ML;

/**
 * Today's goals from what was counted. Pass null for anything that failed to
 * load: its row shows "–" and never counts as done. Stool counts any stool
 * log, "Tried, nothing passed" included (CLAUDE.md). O(1).
 */
export function dailyGoals(counts: {
  stools: number | null;
  meals: number | null;
  waterMl: number | null;
  checkIns: number | null;
  /** The user's water goal in ml; the default 2 L when not given; null = couldn't be read. */
  waterGoalMl?: number | null;
}): GoalRow[] {
  const goalKnown = counts.waterGoalMl !== null;
  const waterGoal = counts.waterGoalMl ?? WATER_GOAL_ML;
  const row = (key: GoalRow['key'], label: string, value: number | null, max: number, shown: (v: number) => string): GoalRow => ({
    key,
    label,
    value,
    max,
    shown: value === null ? '–' : shown(value),
    done: value !== null && value >= max,
  });
  return [
    row('stool', 'Log a stool', counts.stools, 1, (v) => `${v}/1`),
    row('meals', `Log ${MEALS_GOAL} meals`, counts.meals, MEALS_GOAL, (v) => `${v}/${MEALS_GOAL}`),
    // Same units as the + Glass of water tile (formatWater): "250 ml / 2 L".
    // Over the goal still counts (a goal, not a limit): "2.25 L / 2 L", done,
    // like "2/1" for stools. The tick and full bar say it's done; no extra
    // words, so the row's text stays short enough not to squash the label.
    // Goal not known: "Drink water" with "–" (never a guessed 2 L), never done.
    goalKnown
      ? row('water', `Drink ${formatWater(waterGoal)} water`, counts.waterMl, waterGoal, (v) =>
          `${formatWater(v)} / ${formatWater(waterGoal)}`,
        )
      : row('water', 'Drink water', null, waterGoal, String),
    row('mood', 'Mood check-in', counts.checkIns, 1, (v) => `${v}/1`),
  ];
}
