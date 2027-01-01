// =============================================================================
// hooks/useEntryTime.ts: when a new log happened
// -----------------------------------------------------------------------------
// Stage 9b (FR-29 #63), shared by Log stool, Log meal and Log heartburn.
//   opened from Today            no day: the log happened now, nothing is asked
//   opened from History's Add    a day: the user must choose the time first
//   Undo on Saved                the same day and time come back
// An edit never changes an entry's time, so it has no day here either.
// =============================================================================

import { useState } from 'react';

import { clockText, dayParam, isFuture, momentOn, timeParam, type ClockTime } from '@/lib/backdate';
import { oneParam } from '@/lib/params';
import { dayRange } from '@/lib/today';

export const FUTURE_TIME = "That time hasn't happened yet. Please choose an earlier one.";

type RouteValue = string | string[] | undefined;
export type EntryTime = ReturnType<typeof useEntryTime>;

export function useEntryTime(params: { day?: RouteValue; time?: RouteValue; editId?: RouteValue }) {
  // Read once, when the screen opens.
  const [start] = useState(() => {
    const now = new Date();
    const today = dayRange(now).day;
    const day = oneParam(params.editId) ? null : dayParam(oneParam(params.day), today);
    const time = timeParam(oneParam(params.time));
    return { today, day, time: day && time && !isFuture(momentOn(day, time), now) ? time : null };
  });
  const [time, setTime] = useState<ClockTime | null>(start.time);
  const [error, setError] = useState<string | null>(null);
  const { day, today } = start;

  return {
    /** The day picked in History, or null = this log is for now. */
    day,
    today,
    time,
    error,
    /** True until a day's log has its time: nothing can be saved yet. */
    missing: day !== null && time === null,
    /** The user chose a time here, so leaving would lose it. */
    changed: time !== start.time,
    /** A future time is refused and the old one stays. */
    choose(next: ClockTime) {
      if (day === null) return;
      if (isFuture(momentOn(day, next), new Date())) {
        setError(FUTURE_TIME);
        return;
      }
      setError(null);
      setTime(next);
    },
    /** Log it tapped too early: say what's missing, until a time is chosen. */
    ask: () => setError('Choose a time first.'),
    /**
     * Ask just before saving: the phone's clock may have gone back since the time
     * was chosen (e.g. a new time zone). If so, the time must be chosen again.
     */
    stillPast(): boolean {
      if (day === null || time === null || !isFuture(momentOn(day, time), new Date())) return true;
      setTime(null);
      setError(FUTURE_TIME);
      return false;
    },
    /** The moment to save. Throws if the time is missing (the buttons are off then). */
    moment(): Date {
      if (day === null) return new Date();
      if (time === null) throw new Error('Choose a time first.');
      return momentOn(day, time);
    },
    /** For Saved, so its Undo can bring the same day and time back. */
    params: (day && time ? { day, time: clockText(time) } : {}) as { day?: string; time?: string },
  };
}
