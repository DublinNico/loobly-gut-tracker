// =============================================================================
// hooks/useWaterGoal.ts: the user's daily water goal, and "celebrate once a day"
// -----------------------------------------------------------------------------
// #53 (FR-05/FR-13). The goal is saved in user_profile (on the phone only);
// until the user picks one it's the default 2 L. The "goal reached" popup shows
// once per local day: claimCelebration(day) says yes only the first time that
// day, and remembers it in the database so a restart doesn't repeat it.
//
// The pure parts (choices, "did this + reach it?") live in lib/water.ts.
// =============================================================================

import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';

import { getWaterGoal, markWaterGoalCelebrated, setWaterGoal } from '@/db/db';
import { DEFAULT_WATER_GOAL_ML } from '@/lib/water';

type WaterGoalOptions = {
  /** Waited for before each write (Today passes water's afterRemoval, so no write joins an open removal). */
  beforeWrite?: () => Promise<void>;
};

export function useWaterGoal(db: SQLiteDatabase, { beforeWrite }: WaterGoalOptions = {}) {
  // null = not known yet (still loading) or the read failed: never a guessed 2 L.
  const [goalMl, setGoalMl] = useState<number | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  // The day the popup last showed: undefined = not read yet (or the read failed).
  const celebratedRef = useRef<string | null | undefined>(undefined);
  // Counts saves and claims. A read that started before one of them is out of
  // date (it could put back an old goal or "not celebrated"): read again.
  const changesRef = useRef(0);

  /**
   * Reads the goal and the last celebrated day. Never set = the default 2 L.
   * A failed read makes the goal "not known" (Today shows "–"; no popup).
   */
  const load = useCallback(async () => {
    for (;;) {
      const seen = changesRef.current;
      try {
        const profile = await getWaterGoal(db);
        if (changesRef.current !== seen) continue; // a save or claim landed meanwhile
        setGoalMl(profile.goalMl ?? DEFAULT_WATER_GOAL_ML);
        setLoadFailed(false);
        celebratedRef.current = profile.celebratedOn;
      } catch {
        if (changesRef.current !== seen) continue;
        setGoalMl(null);
        setLoadFailed(true);
        celebratedRef.current = undefined; // unknown: claimCelebration reads again
      }
      return;
    }
  }, [db]);

  /** Saves a new goal (1-4 L in 250 ml steps). Throws if the save fails, so the picker can say so. */
  const saveGoal = useCallback(
    async (ml: number) => {
      await beforeWrite?.();
      await setWaterGoal(db, ml);
      changesRef.current += 1;
      // Goal not known (read failed): we can't tell if it changed, so don't
      // guess; claimCelebration reads the database again (it compares with
      // the goal really stored). A known, different goal forgets "celebrated".
      if (goalMl === null) celebratedRef.current = undefined;
      else if (ml !== goalMl) celebratedRef.current = null;
      setGoalMl(ml);
      setLoadFailed(false);
    },
    [db, goalMl, beforeWrite],
  );

  /**
   * The goal was just reached: should the popup show? Yes only the first time
   * on this local day (YYYY-MM-DD). It's remembered BEFORE answering yes: if
   * that can't be saved (or the last day can't be read), the answer is no.
   * Missing one popup is better than showing it twice. O(1).
   */
  const claimCelebration = useCallback(
    async (day: string): Promise<boolean> => {
      if (celebratedRef.current === undefined) {
        try {
          celebratedRef.current = (await getWaterGoal(db)).celebratedOn;
        } catch {
          return false;
        }
      }
      if (celebratedRef.current === day) return false;
      const before = celebratedRef.current;
      celebratedRef.current = day; // a second claim while saving gets "no"
      changesRef.current += 1; // a read already running can't undo this
      try {
        await beforeWrite?.();
        await markWaterGoalCelebrated(db, day);
        celebratedRef.current = day; // a reload during the wait may have put the old day back
        return true;
      } catch {
        celebratedRef.current = before;
        return false;
      } finally {
        changesRef.current += 1; // a read that overlapped the write reads again
      }
    },
    [db, beforeWrite],
  );

  return {
    /** Today's water goal in ml (2 L until the user picks one); null = not known (loading or failed). */
    goalMl,
    /** The goal couldn't be read. */
    loadFailed,
    load,
    saveGoal,
    claimCelebration,
  };
}
