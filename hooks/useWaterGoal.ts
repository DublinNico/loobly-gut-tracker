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

export function useWaterGoal(db: SQLiteDatabase) {
  // null = not known yet (still loading) or the read failed: never a guessed 2 L.
  const [goalMl, setGoalMl] = useState<number | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  // The day the popup last showed: undefined = not read yet (or the read failed).
  const celebratedRef = useRef<string | null | undefined>(undefined);

  /**
   * Reads the goal and the last celebrated day. Never set = the default 2 L.
   * A failed read makes the goal "not known" (Today shows "–"; no popup).
   */
  const load = useCallback(async () => {
    try {
      const profile = await getWaterGoal(db);
      setGoalMl(profile.goalMl ?? DEFAULT_WATER_GOAL_ML);
      setLoadFailed(false);
      celebratedRef.current = profile.celebratedOn;
    } catch {
      setGoalMl(null);
      setLoadFailed(true);
      celebratedRef.current = undefined; // unknown: claimCelebration reads again
    }
  }, [db]);

  /** Saves a new goal (1-4 L in 250 ml steps). Throws if the save fails, so the picker can say so. */
  const saveGoal = useCallback(
    async (ml: number) => {
      await setWaterGoal(db, ml);
      // Goal not known (read failed): we can't tell if it changed, so don't
      // guess; claimCelebration reads the database again (it compares with
      // the goal really stored). A known, different goal forgets "celebrated".
      if (goalMl === null) celebratedRef.current = undefined;
      else if (ml !== goalMl) celebratedRef.current = null;
      setGoalMl(ml);
      setLoadFailed(false);
    },
    [db, goalMl],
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
      try {
        await markWaterGoalCelebrated(db, day);
        return true;
      } catch {
        celebratedRef.current = before;
        return false;
      }
    },
    [db],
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
