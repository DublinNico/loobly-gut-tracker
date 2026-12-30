// Pure logic for the Today screen (Stage 4): which entries belong to "today",
// and how a timeline row reads. No React, no database.
import { bristolInfo, ZONE_LABEL } from '@/lib/bristol';
import { localDay, MAX_UTC_OFFSET_MIN, MIN_UTC_OFFSET_MIN, offsetMinutesAt } from '@/lib/localDay';
import { MEAL_TYPE_LABEL, mealTagLabel, type MealTag, type MealType } from '@/lib/meal';
import { refluxTagLabel, severityText, type RefluxTag, type Severity } from '@/lib/reflux';
import { SYMPTOM_LABEL, type BristolType, type StoolSymptoms } from '@/lib/stool';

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
  const day = localDay(now.toISOString(), offsetMinutesAt(now));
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
  const parts = [meal.tags.map(mealTagLabel).join(', '), meal.description ?? ''].filter((p) => p !== '');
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

/** Gus's line on Today: a full sentence from the user's own logs only. */
export function todayGreeting(count: number): string {
  if (count === 0) return "Nothing logged yet today. Log a stool, a meal or heartburn to get started.";
  if (count === 1) return "You've logged 1 entry today. Nice work keeping track.";
  return `You've logged ${count} entries today. Nice work keeping track.`;
}
