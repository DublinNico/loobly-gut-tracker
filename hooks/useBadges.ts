// =============================================================================
// hooks/useBadges.ts: the badges, for Insights and Saved
// -----------------------------------------------------------------------------
// Stage 10 (FR-21 #25). Reads the logged days and log counts, and lets the pure
// rules in lib/badges.ts do the rest. The screen calls load().
//
// Saved also passes the id of the entry just saved. The badges are then worked
// out twice, with and without that entry: any extra ones are the ones it earned.
//
// badges: null = not known (still loading, or the read failed), never "none".
// =============================================================================

import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';

import { getProgress } from '@/db/db';
import { badgeProgress, badgeStats, newBadges, type Badge, type BadgeState } from '@/lib/badges';
import { dayRange } from '@/lib/today';

type Badges = { badges: BadgeState[] | null; fresh: Badge[]; failed: boolean };
const NOT_KNOWN: Badges = { badges: null, fresh: [], failed: false };

export function useBadges(db: SQLiteDatabase, entryId?: string) {
  const [state, setState] = useState<Badges>(NOT_KNOWN);
  // Numbers each read: only the newest may change the screen (like useProgress).
  const latestRef = useRef(0);

  const load = useCallback(async () => {
    const mine = ++latestRef.current;
    let next: Badges = { ...NOT_KNOWN, failed: true };
    try {
      const today = dayRange(new Date()).day;
      const all = await getProgress(db);
      const after = badgeStats(all.days, all.counts, today);
      let fresh: Badge[] = [];
      if (entryId) {
        const others = await getProgress(db, entryId);
        fresh = newBadges(badgeStats(others.days, others.counts, today), after);
      }
      next = { badges: badgeProgress(after), fresh, failed: false };
    } catch {
      // Couldn't be read: say so rather than show every badge as locked.
    }
    if (mine === latestRef.current) setState(next);
  }, [db, entryId]);

  return { ...state, load };
}
