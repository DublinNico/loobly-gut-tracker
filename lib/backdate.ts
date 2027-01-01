// Pure logic: an entry added later, to a day picked in History (Stage 9b, FR-29 #63).
//
// The user picks the day and the clock time; together they make the moment the
// entry HAPPENED (`logged_at`). When it was typed in stays in `created_at`.
// Everything here is O(1).

import { addDays } from '@/lib/localDay';

/** A time on the clock, 24-hour. */
export type ClockTime = { hour: number; minute: number };

/** The time a mood check-in gets on a past day: it's one per day, so never asked. */
export const MIDDAY: ClockTime = { hour: 12, minute: 0 };

/**
 * That time on that local day. Date works out the phone's offset for the DATE,
 * so a summer entry added in winter is right. A time the clocks skip in spring
 * moves on an hour; one that happens twice in autumn is the first of the two.
 */
export function momentOn(day: string, time: ClockTime): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date, time.hour, time.minute);
}

/** Has it not happened yet? This very minute has. */
export function isFuture(moment: Date, now: Date): boolean {
  return moment.getTime() > now.getTime();
}

/** A day from a route parameter: a real 'YYYY-MM-DD' up to today, else null. */
export function dayParam(value: string | null, today: string): string | null {
  if (value === null || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const ms = Date.parse(`${value}T00:00:00Z`);
  // 2027-02-30 is either refused or turned into 2 March, so check it comes back the same.
  if (Number.isNaN(ms) || addDays(value, 0) !== value) return null;
  return value <= today ? value : null;
}

/** A time from a route parameter, 'HH:MM', else null. */
export function timeParam(value: string | null): ClockTime | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value ?? '');
  return match ? { hour: Number(match[1]), minute: Number(match[2]) } : null;
}

/** '08:05', as times read everywhere else in the app. */
export function clockText({ hour, minute }: ClockTime): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}
