// =============================================================================
// hooks/useTodayWater.ts: everything + Glass of water does on Today, as one hook
// -----------------------------------------------------------------------------
// Today's water total, + Glass of water, − and "Remove all" (Stage 7, FR-05). The
// Today screen only draws what this returns.
//
// - + Glass of water (CLAUDE.md Motion, "Respond fast"): the total goes up on the tap,
//   THEN the glass is saved; a failed save takes it back off with an error.
// - − takes off today's newest glass, any time; "Remove all" every glass of
//   today (the screen asks first). This replaces the Undo toast for water:
//   a wrong tap on + is fixed with −, at any time, not only for 5 seconds.
// - TalkBack hears every change ("250 ml added. 750 ml today."), since no
//   toast appears.
// - Never a made-up total: if today's total isn't known (failed read, or
//   midnight passed while Today was open), + saves first and then reads it.
// - A read that started before a tap is thrown away and read again, so a
//   slow read never wipes out a tap.
// - Everything is a soft delete (deleted_at), never a hard delete.
// =============================================================================

import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import { insertWater, removeAllWater, removeLastWater, waterTotalForDay } from '@/db/db';
import { dayRange } from '@/lib/today';
import {
  DEFAULT_WATER_GOAL_ML,
  GLASS_ML,
  reachedGoal,
  WATER_ADD_FAILED,
  WATER_REMOVE_FAILED,
  waterChangeText,
} from '@/lib/water';

export function useTodayWater(db: SQLiteDatabase) {
  // Today's total in ml as shown (null = not known: still loading, or the read failed).
  const [ml, setMl] = useState<number | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Bumped once per + tap: QuickLogButton plays its tick and pulse.
  const [confirmKey, setConfirmKey] = useState(0);
  // Bumped when a + (once saved) took today's total up to the goal (#53):
  // Today then checks whether the "goal reached" popup has shown today.
  const [goalReachedKey, setGoalReachedKey] = useState(0);
  // The total as shown right now (state lands on the next render; this is
  // current at once, so quick taps build on each other).
  const shownRef = useRef<number | null>(null);
  // Which local day that total is for: after midnight it's yesterday's.
  const dayRef = useRef<string | null>(null);
  // Counts every change made on screen. A read that started before a change
  // can't include it, so load() throws that read away and reads again.
  const editsRef = useRef(0);
  // Saves still running: − waits for them, so + then − straight away removes
  // that glass (instead of finding nothing yet).
  const pendingRef = useRef(new Set<Promise<string>>());
  // − and "Remove all" run one after another, never dropped (fast taps all count).
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  // The removal running right now (its transaction is open), or null. + waits for it.
  const removingRef = useRef<Promise<void> | null>(null);

  /** Sets the total shown, and remembers which day it's for. */
  const show = useCallback((total: number | null, day: string | null) => {
    shownRef.current = total;
    dayRef.current = day;
    setMl(total);
  }, []);

  /**
   * Today's total from the database. If anything changed on screen while
   * reading, that read is out of date: read again. A failed read keeps the
   * buttons working (the total is then "not known", never 0).
   */
  const load = useCallback(async () => {
    for (;;) {
      // A glass still saving isn't in the database yet: wait until none is
      // (a + tapped while waiting joins the wait), then note the taps and start
      // the read in the same step. A tap after that makes us read again.
      while (pendingRef.current.size > 0) await Promise.allSettled([...pendingRef.current]);
      const seen = editsRef.current;
      const range = dayRange(new Date());
      try {
        const total = await waterTotalForDay(db, range);
        if (editsRef.current !== seen) continue; // a tap landed meanwhile
        show(total, range.day);
        setLoadFailed(false);
      } catch {
        show(null, null); // forget the old total: never add to a stale number
        setLoadFailed(true);
      }
      return;
    }
  }, [db, show]);

  /** After midnight the shown total is yesterday's: forget it. Returns whether it's still known. */
  function totalKnownForToday(): boolean {
    if (shownRef.current !== null && dayRef.current !== dayRange(new Date()).day) show(null, null);
    return shownRef.current !== null;
  }

  /** Changes the known total by `delta` ml (never below 0) and returns the new total. */
  function change(delta: number): number {
    const next = Math.max(0, (shownRef.current ?? 0) + delta);
    show(next, dayRef.current);
    return next;
  }

  /**
   * + Glass of water: one glass. With today's total known, it goes up at once, then
   * saves (a failed save takes it back off). Not known (failed read, or a new
   * day): save first, then read the real total. Never guess.
   */
  async function add(goalMl: number | null = DEFAULT_WATER_GOAL_ML) {
    setError(null);
    editsRef.current += 1;
    const known = totalKnownForToday();
    // Did this glass reach the goal? Only when the total before it and the
    // goal are both known (a goal that couldn't be read never celebrates).
    let reached = false;
    if (known) {
      reached = goalMl !== null && reachedGoal(shownRef.current, (shownRef.current ?? 0) + GLASS_ML, goalMl);
      const total = change(GLASS_ML);
      AccessibilityInfo.announceForAccessibility(waterChangeText('added', GLASS_ML, total));
    }
    // A removal's transaction may be open on the same connection: let it end
    // first, so this glass can't be rolled back with it. The screen already
    // shows the glass; only the save waits.
    const glass = (removingRef.current ?? Promise.resolve()).then(() => insertWater(db));
    pendingRef.current.add(glass);
    try {
      await glass;
      // The tick and pulse say "saved", so they wait for the save (a few ms).
      setConfirmKey((n) => n + 1);
      // Like the tick: only once it's saved. And only if the total is still at
      // the goal: an earlier glass whose save failed was taken back off, so
      // this one may not reach it after all.
      if (reached && goalMl !== null && (shownRef.current ?? 0) >= goalMl) setGoalReachedKey((n) => n + 1);
      // Not known before, or forgotten while saving (a failed read): read the real total.
      if (!known || shownRef.current === null) {
        pendingRef.current.delete(glass);
        await load();
      }
    } catch {
      if (known) change(-GLASS_ML);
      setError(WATER_ADD_FAILED);
    } finally {
      pendingRef.current.delete(glass);
    }
  }

  /** − (`'last'`) or "Remove all" (`'all'`): soft-deletes today's newest glass, or all of today's. */
  async function removeNow(which: 'last' | 'all') {
    setError(null);
    try {
      // Wait until no glass is saving (a + tapped while waiting joins the wait),
      // then start the removal in the same step, so no glass can start inside it.
      while (pendingRef.current.size > 0) await Promise.allSettled([...pendingRef.current]);
      const range = dayRange(new Date());
      const removing = which === 'all' ? removeAllWater(db, range) : removeLastWater(db, range);
      removingRef.current = removing.then(
        () => undefined,
        () => undefined,
      );
      let removed;
      try {
        removed = await removing;
      } finally {
        removingRef.current = null;
      }
      editsRef.current += 1;
      // Read the real total instead of subtracting: an expo-sqlite transaction
      // isn't exclusive, so a reload that ran mid-removal may already have
      // seen the glass gone (subtracting again would count it twice).
      await load();
      if (removed && removed.ids.length > 0 && shownRef.current !== null) {
        AccessibilityInfo.announceForAccessibility(waterChangeText('removed', removed.ml, shownRef.current));
      }
    } catch {
      setError(WATER_REMOVE_FAILED);
    }
  }

  /** Queues a removal: each tap waits for the one before, and none is dropped. */
  function remove(which: 'last' | 'all'): Promise<void> {
    queueRef.current = queueRef.current.then(() => removeNow(which));
    return queueRef.current;
  }

  return {
    /** Today's total in ml (null = not known). */
    ml,
    loadFailed,
    error,
    confirmKey,
    goalReachedKey,
    load,
    /** + Glass of water. Pass the user's goal so reaching it can be celebrated. */
    add,
    removeLast: () => remove('last'),
    removeAll: () => remove('all'),
  };
}
