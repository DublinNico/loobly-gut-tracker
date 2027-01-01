// =============================================================================
// hooks/useHistory.ts: what the History tab shows
// -----------------------------------------------------------------------------
// Stage 9a (FR-29 #63). Holds the chosen day and Week or Month, and reads that
// day's entries, its water total and the dots for the days on screen. The week
// or month always follows the chosen day, so the two can't disagree.
//
// load() changes whenever the chosen day or view does; the screen runs it on
// focus, so choosing a day and coming back from an edit both read again.
// =============================================================================

import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { getDayMarks, listDayEntries, waterTotalForDay } from '@/db/db';
import type { DayListState } from '@/components/DayLog';
import { canGoNext, daysShown, shiftPeriod, type CalendarView, type DayMarks, type LogKind } from '@/lib/calendar';
import { dayRange, dayRangeFor } from '@/lib/today';

const NO_MARKS: DayMarks = new Map();
const NO_KINDS: ReadonlySet<LogKind> = new Set();
const LOADING: DayListState = { status: 'loading' };

type Place = { today: string; selected: string; view: CalendarView };
/** One finished read. It says which day it's for, so it never shows under another. */
type Read = { day: string; list: DayListState; waterMl: number | null; marks: DayMarks | null };

export function useHistory(db: SQLiteDatabase) {
  const [place, setPlace] = useState<Place>(() => {
    const today = dayRange(new Date()).day;
    return { today, selected: today, view: 'week' };
  });
  const [read, setRead] = useState<Read | null>(null);
  const { today, selected, view } = place;
  const days = useMemo(() => daysShown(view, selected), [view, selected]);

  // Numbers each read: a slow one for an earlier tap must not replace a newer one.
  const latestRef = useRef(0);
  const load = useCallback(async () => {
    const mine = ++latestRef.current;
    const range = dayRangeFor(selected);
    // Each part may fail on its own; the others still show.
    const [list, waterMl, marks] = await Promise.all([
      listDayEntries(db, range).then(
        (entries): DayListState => ({ status: 'loaded', ...entries }),
        (): DayListState => ({ status: 'failed' }),
      ),
      waterTotalForDay(db, range).catch(() => null),
      // Every day that was read gets a set, empty or not, so a day with no set
      // means "not known" (still loading, or the read failed), never "nothing".
      getDayMarks(db, days[0], days[days.length - 1]).then(
        (found): DayMarks => new Map(days.map((d) => [d, found.get(d) ?? NO_KINDS])),
        () => null,
      ),
    ]);
    if (mine === latestRef.current) setRead({ day: selected, list, waterMl, marks });
  }, [db, selected, days]);

  // For DayLog: a delete can finish after another day was chosen, and must then
  // read what's chosen NOW, not the day it was tapped on.
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  }, [load]);
  const reload = useCallback(() => loadRef.current(), []);

  /** Midnight may have passed: if today was chosen, move on to the new today. */
  const refreshToday = useCallback(() => {
    const now = dayRange(new Date()).day;
    setPlace((p) =>
      p.today === now
        ? p
        : { ...p, today: now, selected: p.selected === p.today || p.selected > now ? now : p.selected },
    );
  }, []);

  const current = read?.day === selected ? read : null;
  return {
    today,
    selected,
    view,
    days,
    list: current?.list ?? LOADING,
    /** The chosen day's water; null = still loading, or `waterFailed`. */
    waterMl: current?.waterMl ?? null,
    waterFailed: current !== null && current.waterMl === null,
    /** Dots by day. The last ones stay up while the next are read, so they don't blink. */
    marks: read?.marks ?? NO_MARKS,
    marksFailed: read !== null && read.marks === null,
    canGoNext: canGoNext(view, selected, today),
    select: (day: string) => setPlace((p) => (day > p.today ? p : { ...p, selected: day })),
    setView: (next: CalendarView) => setPlace((p) => ({ ...p, view: next })),
    move: (direction: 1 | -1) =>
      setPlace((p) => ({ ...p, selected: shiftPeriod(p.view, p.selected, direction, p.today) })),
    load,
    reload,
    refreshToday,
  };
}
