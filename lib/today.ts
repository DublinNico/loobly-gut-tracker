// Pure logic for the Today screen (Stage 4): which entries belong to "today",
// and how a timeline row reads. No React, no database.
import { moodLabel, sleepText, type CheckInForm, type Mood } from '@/lib/checkIn';
import { bristolLabel, zoneOf } from '@/lib/bristol';
import type { T } from '@/lib/i18n/translate';
import { localDay, MAX_UTC_OFFSET_MIN, MIN_UTC_OFFSET_MIN, offsetMinutesAt } from '@/lib/localDay';
import { mealTagNames, mealTypeLabel, type MealTag, type MealType } from '@/lib/meal';
import { refluxTagLabel, severityText, type RefluxTag, type Severity } from '@/lib/reflux';
import { SYMPTOMS, type BristolType, type StoolSymptoms } from '@/lib/stool';
import { DEFAULT_WATER_GOAL_ML } from '@/lib/water';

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

/**
 * An entry in words. `title` and `detail` are what TalkBack reads, in full.
 * `name` and `more` are the same facts as the row shows them: a short name, and a
 * small line under it.
 */
export type EntryText = { title: string; detail: string | null; name: string; more: string | null };

/** Joins the parts that aren't empty: "Breakfast · Dairy". null if none are. O(n). */
function joined(parts: readonly (string | null)[]): string | null {
  return parts.filter(Boolean).join(' · ') || null;
}

/** The words for one stool entry on the timeline. O(1). */
export function entryText(t: T, entry: {
  passed: boolean;
  bristolType: BristolType | null;
  symptoms: StoolSymptoms;
}): EntryText {
  let title = t('entry.nothingPassed');
  let name = title;
  let type: string | null = null;
  if (entry.passed && entry.bristolType !== null) {
    const words = { type: entry.bristolType, label: bristolLabel(t, entry.bristolType), zone: t(`zones.${zoneOf(entry.bristolType)}`) };
    title = t('bristol.title', words);
    name = words.label;
    type = t('bristol.short', words);
  }
  const ticked = SYMPTOMS.filter((k) => entry.symptoms[k]).map((k) => t(`symptoms.${k}`));
  const detail = ticked.length > 0 ? ticked.join(', ') : null;
  return { title, detail, name, more: joined([type, detail]) };
}

/** The words for one meal: type as title; tags, then the description. The row is named after the description. O(k). */
export function mealEntryText(t: T, meal: { mealType: MealType; tags: readonly MealTag[]; description: string | null }): EntryText {
  const title = mealTypeLabel(t, meal.mealType);
  const tags = mealTagNames(t, meal.tags);
  const detail = joined([tags, meal.description]);
  return { title, detail, name: meal.description || title, more: joined([meal.description ? title : null, tags]) };
}

/** The words for one heartburn entry: "Heartburn 3 · Uncomfortable" or "No heartburn"; tags as the detail. O(k). */
export function refluxEntryText(t: T, entry: { severity: Severity; tags: readonly RefluxTag[] }): EntryText {
  if (entry.severity === 0) {
    const none = t('entry.noHeartburn');
    return { title: none, detail: null, name: none, more: null };
  }
  const title = t('entry.heartburn', { severity: severityText(t, entry.severity) });
  const detail = entry.tags.length > 0 ? entry.tags.map((tag) => refluxTagLabel(t, tag)).join(', ') : null;
  return { title, detail, name: title, more: detail };
}

/** The words for a check-in: "Mood: Good"; only the answered questions as the detail. O(1). */
export function checkInEntryText(t: T, entry: CheckInForm & { mood: Mood }): EntryText {
  const parts: string[] = [];
  if (entry.stress !== null) parts.push(t('entry.stress', { level: entry.stress }));
  if (entry.sleepHours !== null) parts.push(t('entry.slept', { hours: sleepText(t, entry.sleepHours) }));
  if (entry.movement !== null) {
    parts.push(entry.movement === 'none' ? t('entry.notMoved') : t(`movement.${entry.movement}`));
  }
  const title = t('entry.mood', { mood: moodLabel(t, entry.mood) });
  const detail = joined(parts);
  return { title, detail, name: title, more: detail };
}

// ---- Daily goals: Gus's sentence and the rings on Today -------------------------
// Targets are fixed for now (FR-13 personalises them from onboarding later).
// Numbers come only from the user's own logs.

/** One goal. `value` null = couldn't be read, which never counts as done. */
export type GoalRow = {
  key: 'stool' | 'meals' | 'water' | 'mood';
  value: number | null;
  max: number;
  done: boolean;
};

export const MEALS_GOAL = 3;
/** The default water goal (the user can pick their own: lib/water.ts). */
export const WATER_GOAL_ML = DEFAULT_WATER_GOAL_ML;

/**
 * Today's goals from what was counted. Pass null for anything that failed to
 * load. Stool counts any stool log, "Tried, nothing passed" included
 * (CLAUDE.md). Over a goal still counts as done: it isn't a limit. O(1).
 */
export function dailyGoals(counts: {
  stools: number | null;
  meals: number | null;
  waterMl: number | null;
  checkIns: number | null;
  /** The user's water goal in ml; the default 2 L when not given; null = couldn't be read. */
  waterGoalMl?: number | null;
}): GoalRow[] {
  const row = (key: GoalRow['key'], value: number | null, max: number): GoalRow => ({
    key,
    value,
    max,
    done: value !== null && value >= max,
  });
  return [
    row('stool', counts.stools, 1),
    row('meals', counts.meals, MEALS_GOAL),
    // Goal not known: never done, and never judged against a guessed 2 L.
    row('water', counts.waterGoalMl === null ? null : counts.waterMl, counts.waterGoalMl ?? WATER_GOAL_ML),
    row('mood', counts.checkIns, 1),
  ];
}
