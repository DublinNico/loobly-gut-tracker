// =============================================================================
// hooks/useInsights.ts: what the top of Insights shows
// -----------------------------------------------------------------------------
// Stage 11 and 11b (FR-15 #19, part of FR-16 #20). Reads the last 90 days of
// stools, meals, heartburn and check-ins in one go, and lets lib/insights/ do the
// counting. A month always fits in that, so Week/Month only counts again: no new
// read, no waiting.
//
// The screen runs load() on focus, so coming back from a log reads again. "Today"
// is worked out on every read, so a screen left open past midnight moves on.
// =============================================================================
import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useMemo, useRef, useState } from 'react';

import { getCheckInFacts, getMealFacts, getRefluxFacts, getStoolFacts } from '@/db/db';
import { monthDays, weekOf, type CalendarView } from '@/lib/calendar';
import { averageSleep, heartburnDays } from '@/lib/insights/averages';
import type { CheckInFact, MealFact, RefluxFact, StoolFact } from '@/lib/insights/facts';
import { bestPattern, PATTERN_DAYS } from '@/lib/insights/pattern';
import { chartDays } from '@/lib/insights/stoolChart';
import { addDays } from '@/lib/localDay';
import { dayRange } from '@/lib/today';

/** One finished read. */
type Facts = {
  /** When it was read. */
  now: Date;
  today: string;
  /** The first day read. */
  from: string;
  stools: StoolFact[];
  meals: MealFact[];
  reflux: RefluxFact[];
  checkIns: CheckInFact[];
};

export function useInsights(db: SQLiteDatabase) {
  const [view, setView] = useState<CalendarView>('week');
  const [{ facts, failed }, setState] = useState<{ facts: Facts | null; failed: boolean }>({ facts: null, failed: false });
  // Numbers each read: only the newest may change the screen (like useHistory).
  const latestRef = useRef(0);

  const load = useCallback(async () => {
    const mine = ++latestRef.current;
    let next: { facts: Facts | null; failed: boolean } = { facts: null, failed: true };
    try {
      const now = new Date();
      const today = dayRange(now).day;
      const from = addDays(today, 1 - PATTERN_DAYS);
      // To the end of this week or month, whichever is later: a log can be "ahead" after flying west.
      const to = [weekOf(today)[6], monthDays(today).at(-1)!].sort()[1];
      const [stools, meals, reflux, checkIns] = await Promise.all([
        getStoolFacts(db, from, to),
        getMealFacts(db, from, to),
        getRefluxFacts(db, from, to),
        getCheckInFacts(db, from, to),
      ]);
      next = { facts: { now, today, from, stools, meals, reflux, checkIns }, failed: false };
    } catch {
      // Couldn't be read: say so, rather than draw an empty chart.
    }
    if (mine === latestRef.current) setState(next);
  }, [db]);

  /** The chart and the two numbers, for the week or month picked. */
  const period = useMemo(() => {
    if (!facts) return null;
    const { today } = facts;
    const days = view === 'week' ? weekOf(today) : monthDays(today);
    return {
      view,
      today,
      days: chartDays(facts.stools, days),
      heartburn: heartburnDays(facts.reflux, days),
      sleep: averageSleep(facts.checkIns, days),
    };
  }, [facts, view]);
  /** The same for both: it always looks at 90 days. */
  const pattern = useMemo(() => (facts ? bestPattern(facts, facts.from, facts.now) : null), [facts]);

  return { view, setView, period, pattern, failed, load };
}
