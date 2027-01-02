// =============================================================================
// hooks/useInsights.ts: what the chart on Insights shows
// -----------------------------------------------------------------------------
// Stage 11 (FR-15 #19). Holds Week or Month, reads that period's stools and the
// day of the last real poo, and lets lib/insights/ do the counting.
//
// load() changes with the view; the screen runs it on focus, so switching and
// coming back from a log both read again. "Today" is worked out on every read,
// so a screen left open past midnight moves on.
// =============================================================================
import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';

import { getLastPooDay, getStoolFacts } from '@/db/db';
import { monthDays, weekOf, type CalendarView } from '@/lib/calendar';
import { daysSincePooDay } from '@/lib/insights/lastPoo';
import { chartDays, type ChartDay } from '@/lib/insights/stoolChart';
import { dayRange } from '@/lib/today';

/** One finished read. It carries its own view, so a week never shows under "Month". */
export type InsightsChart = {
  view: CalendarView;
  today: string;
  days: ChartDay[];
  /** Whole days since the last logged poo; null = none logged ever. */
  daysSincePoo: number | null;
};

export function useInsights(db: SQLiteDatabase) {
  const [view, setView] = useState<CalendarView>('week');
  const [state, setState] = useState<{ chart: InsightsChart | null; failed: boolean }>({ chart: null, failed: false });
  // Numbers each read: only the newest may change the screen (like useHistory).
  const latestRef = useRef(0);

  const load = useCallback(async () => {
    const mine = ++latestRef.current;
    let next: typeof state = { chart: null, failed: true };
    try {
      const today = dayRange(new Date()).day;
      const days = view === 'week' ? weekOf(today) : monthDays(today);
      const [stools, lastPoo] = await Promise.all([
        getStoolFacts(db, days[0], days[days.length - 1]),
        getLastPooDay(db),
      ]);
      const chart = { view, today, days: chartDays(stools, days), daysSincePoo: daysSincePooDay(lastPoo, today) };
      next = { chart, failed: false };
    } catch {
      // Couldn't be read: say so, rather than draw an empty chart.
    }
    if (mine === latestRef.current) setState(next);
  }, [db, view]);

  return { view, setView, ...state, load };
}
