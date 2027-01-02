// Pure logic: which LOCAL calendar day an entry belongs to (EN-05).
//
// Why this exists: times are stored in UTC (docs/architecture.md). But "today",
// streaks and "logged days" are about the user's own calendar. A poo at 00:30
// in Dublin in July is 23:30 UTC the day BEFORE, so grouping by the UTC date
// would put it on the wrong day.
//
// So every log row also stores `utc_offset_min`: how many minutes the phone's
// clock was ahead of UTC when the entry happened. Local time = UTC + offset.
//   Dublin winter 0, Dublin summer +60, New York -300 / -240, India +330.
// It's saved at `logged_at` (not "now"), so a backdated entry from before a
// clocks-change gets that day's offset, and it never changes afterwards, so a
// trip abroad doesn't move old entries to another day.
//
// db/queries.ts has the same rule in SQL (LOCAL_DAY_SQL); a schema test checks
// that both always give the same answer.

/** Lowest and highest real UTC offsets in minutes (UTC-12:00 to UTC+14:00). */
export const MIN_UTC_OFFSET_MIN = -720;
export const MAX_UTC_OFFSET_MIN = 840;

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

/**
 * Minutes EAST of UTC on this phone at `instant` (Dublin summer = +60).
 * JavaScript's getTimezoneOffset() has the opposite sign (-60 for Dublin
 * summer), hence the minus. `|| 0` turns -0 into 0. O(1).
 */
export function offsetMinutesAt(instant: Date): number {
  return -instant.getTimezoneOffset() || 0;
}

/**
 * The local day 'YYYY-MM-DD' of a UTC time, given the offset saved with it.
 * A NULL offset (rows saved before EN-05) is treated as UTC: correct for all
 * of them, since they were made in Ireland in winter. Local 00:00:00 is the
 * start of the new day. O(1).
 */
export function localDay(utcIso: string, offsetMin: number | null): string {
  const ms = Date.parse(utcIso);
  if (Number.isNaN(ms)) throw new Error(`Not a valid time: ${utcIso}`);
  // Shift by the offset, then read the date in UTC: that IS the local date.
  return new Date(ms + (offsetMin ?? 0) * MS_PER_MINUTE).toISOString().slice(0, 10);
}

/**
 * Whole calendar days from `fromDay` to `toDay` (both 'YYYY-MM-DD'):
 * same day 0, yesterday to today 1; negative if `toDay` is earlier.
 * Both are read as UTC midnights, so clocks-changes never give 0.96 days. O(1).
 */
export function daysBetween(fromDay: string, toDay: string): number {
  const from = Date.parse(`${fromDay}T00:00:00Z`);
  const to = Date.parse(`${toDay}T00:00:00Z`);
  if (Number.isNaN(from) || Number.isNaN(to)) throw new Error(`Not a valid day: ${fromDay} / ${toDay}`);
  return Math.round((to - from) / MS_PER_DAY);
}

/** The day after (n = 1) or before (n = -1) a 'YYYY-MM-DD' day. O(1). */
export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * MS_PER_DAY).toISOString().slice(0, 10);
}
