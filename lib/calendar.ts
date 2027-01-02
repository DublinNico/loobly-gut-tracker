// Pure logic: the days History shows (Stage 9a, FR-29 #63).
//
// Days are text, 'YYYY-MM-DD' (lib/localDay.ts), and every step is a whole
// calendar day, so a clock change can never skip or repeat one. Weeks start on
// Monday, as in Ireland. All of this is O(1): at most 42 days.

import { addDays, daysBetween } from '@/lib/localDay';
import { spokenStools, type StoolDay } from '@/lib/stoolDays';

export type CalendarView = 'week' | 'month';

/** The kinds of log a day can have, in the order TalkBack reads them. */
export const LOG_KINDS = ['stool', 'meal', 'reflux', 'checkin', 'water'] as const;
export type LogKind = (typeof LOG_KINDS)[number];
/** Each kind in words, for TalkBack. */
export const LOG_KIND_LABEL: Record<LogKind, string> = {
  stool: 'Stool',
  meal: 'Meal',
  reflux: 'Heartburn',
  checkin: 'Mood',
  water: 'Water',
};
/**
 * Which kinds were logged on each day. A Set, so no kind can count twice.
 * An empty set = nothing logged; no set at all = not known (e.g. not read yet).
 */
export type DayMarks = ReadonlyMap<string, ReadonlySet<LogKind>>;

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
/** A Monday to count weekdays from. */
const A_MONDAY = '2024-01-01';

/** 0 = Monday ... 6 = Sunday. (The second % 7 keeps days before A_MONDAY positive.) */
function weekdayIndex(day: string): number {
  return ((daysBetween(A_MONDAY, day) % 7) + 7) % 7;
}
/** "Wednesday". */
export const weekdayName = (day: string): string => WEEKDAYS[weekdayIndex(day)];
const year = (day: string) => Number(day.slice(0, 4));
const month = (day: string) => Number(day.slice(5, 7));
/** The day of the month: '2026-12-31' -> 31. */
export const dayNumber = (day: string) => Number(day.slice(8, 10));

/** The Monday-to-Sunday week that contains `day`. */
export function weekOf(day: string): string[] {
  const monday = addDays(day, -weekdayIndex(day));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** Every day of the month of `day`, the 1st to the last (28 to 31 of them). */
export function monthDays(day: string): string[] {
  return monthGrid(day).filter((d) => d.slice(0, 7) === day.slice(0, 7));
}

/** Whole weeks (4 to 6 of them) that cover the month of `day`. */
export function monthGrid(day: string): string[] {
  const first = `${day.slice(0, 7)}-01`;
  const last = addDays(shiftMonth(first, 1), -1);
  const start = weekOf(first)[0];
  const length = daysBetween(start, weekOf(last)[6]) + 1;
  return Array.from({ length }, (_, i) => addDays(start, i));
}

/** The days on screen for the chosen day. */
export function daysShown(view: CalendarView, day: string): string[] {
  return view === 'week' ? weekOf(day) : monthGrid(day);
}

/** The same day n months away; the 31st becomes the last day of a shorter month. */
export function shiftMonth(day: string, n: number): string {
  const months = year(day) * 12 + (month(day) - 1) + n;
  const first = `${String(Math.floor(months / 12)).padStart(4, '0')}-${String((months % 12) + 1).padStart(2, '0')}-01`;
  // Day 32 of any month falls in the next one, so this finds the month's length.
  const length = 32 - dayNumber(addDays(first, 31));
  return addDays(first, Math.min(dayNumber(day), length) - 1);
}

/** One week or month back (-1) or on (1), but never past today. */
export function shiftPeriod(view: CalendarView, day: string, direction: 1 | -1, today: string): string {
  const moved = view === 'week' ? addDays(day, 7 * direction) : shiftMonth(day, direction);
  return moved > today ? today : moved; // 'YYYY-MM-DD' text sorts in date order
}

/** Is there a later week or month to go to? Not once today is on screen. */
export function canGoNext(view: CalendarView, day: string, today: string): boolean {
  return view === 'week' ? weekOf(day)[6] < today : day.slice(0, 7) < today.slice(0, 7);
}

/** The title over the days: "December". Its year goes under it, so the title stays on one line. */
export function monthTitle(day: string): string {
  return MONTHS[month(day) - 1];
}

/**
 * The small line under it: "2026" for a month; "28 Dec to 3 Jan" for a week, with
 * the year when the chosen day isn't in this one. A month always has its year, so
 * the calendar doesn't jump down when you go back past New Year.
 */
export function periodLabel(view: CalendarView, day: string, today: string): string {
  if (view === 'month') return String(year(day));
  const week = weekOf(day);
  const short = (d: string) => `${dayNumber(d)} ${MONTHS[month(d) - 1].slice(0, 3)}`;
  const dates = `${short(week[0])} to ${short(week[6])}`;
  return year(day) === year(today) ? dates : `${dates} ${year(week[6])}`;
}

/** "Today", "Yesterday", or "Monday 28 December" (with the year if it isn't this year). */
export function dayLabel(day: string, today: string): string {
  const ago = daysBetween(day, today);
  if (ago === 0) return 'Today';
  if (ago === 1) return 'Yesterday';
  return fullDate(day, today);
}

function fullDate(day: string, today: string): string {
  const date = `${WEEKDAYS[weekdayIndex(day)]} ${dayNumber(day)} ${MONTHS[month(day) - 1]}`;
  return year(day) === year(today) ? date : `${date} ${year(day)}`;
}

/**
 * What TalkBack reads for a day: "Monday 28 December, today, healthy stool, water logged".
 * The stool result (lib/stoolDays.ts) takes the place of the word "stool".
 */
export function spokenDay(day: string, today: string, kinds: ReadonlySet<LogKind> | undefined, stools?: StoolDay): string {
  const parts = [fullDate(day, today)];
  if (day === today) parts.push('today');
  const result = spokenStools(stools);
  const logged = LOG_KINDS.filter((k) => kinds?.has(k)).map((k) =>
    k === 'stool' && result ? result : LOG_KIND_LABEL[k].toLowerCase(),
  );
  if (logged.length > 0) parts.push(`${logged.join(', ')} logged`);
  else if (kinds && day <= today) parts.push('nothing logged'); // only when we know
  return parts.join(', ');
}
