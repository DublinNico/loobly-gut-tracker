// =============================================================================
// hooks/useProgress.ts: the streak and total XP, for Today and Saved
// -----------------------------------------------------------------------------
// Stage 8 (FR-13 #17). Reads the logged days and log counts, and lets the pure
// rules in lib/streak.ts and lib/xp.ts work out the numbers. The screen calls
// load() when it opens and after anything that adds or removes a log.
//
// null = not known (still loading, or the read failed): shown as "–", never 0.
// =============================================================================

import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';

import { getProgress } from '@/db/db';
import { currentStreak } from '@/lib/streak';
import { dayRange } from '@/lib/today';
import { totalXp } from '@/lib/xp';

/** `days` = every local day with a log, for the week on Saved. */
type Progress = { streak: number | null; xp: number | null; days: readonly string[] | null };
const NOT_KNOWN: Progress = { streak: null, xp: null, days: null };

export function useProgress(db: SQLiteDatabase) {
  const [progress, setProgress] = useState<Progress>(NOT_KNOWN);
  // True once the first read has answered, even if it failed.
  const [settled, setSettled] = useState(false);
  // Numbers each read. Only the newest may change the screen: an older one
  // that answers late could miss the log that was just saved.
  const latestRef = useRef(0);

  const load = useCallback(async () => {
    const mine = ++latestRef.current;
    let next = NOT_KNOWN;
    try {
      const { days, counts } = await getProgress(db);
      next = { streak: currentStreak(days, dayRange(new Date()).day), xp: totalXp(counts), days };
    } catch {
      // Couldn't be read: "–" rather than an old or made-up number.
    }
    if (mine !== latestRef.current) return;
    setProgress(next);
    setSettled(true);
  }, [db]);

  return { ...progress, settled, load };
}
