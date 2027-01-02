// The plain facts the insight functions read (EN-05).
//
// Insights never touch the database directly: db/ turns rows into these
// objects, and the pure functions in lib/insights/ work out the stats. That
// keeps the counting rules testable with small, hand-made examples.
//
// Every fact carries `deletedAt` on purpose: the functions skip deleted
// (undone) entries themselves, so a caller that forgets to filter can't
// change a stat (CLAUDE.md: insights ignore deleted rows).
import { localDay } from '@/lib/localDay';

/** Fields every logged fact has. */
type LoggedFact = {
  id: string;
  /** When it happened, ISO 8601 in UTC (logged_at). */
  at: string;
  /** Minutes ahead of UTC when it happened (utc_offset_min); null = UTC. */
  offsetMin: number | null;
  /** Set once undone (soft delete); null = live. */
  deletedAt: string | null;
};

/** A meal and its food tags (e.g. 'spicy', 'dairy'). */
export type MealFact = LoggedFact & { tags: readonly string[] };

/** A heartburn log. 0 = "No heartburn" (a symptom-free check), 1-5 = an episode. */
export type RefluxFact = LoggedFact & { severity: 0 | 1 | 2 | 3 | 4 | 5 };

/** A stool log. passed = false is "Tried, nothing passed" (no Bristol type). */
export type StoolFact = LoggedFact & { passed: boolean; bristolType: number | null };

/** A check-in's sleep answer, in hours; null = not answered. */
export type CheckInFact = LoggedFact & { sleepHours: number | null };

/** True for an entry that hasn't been undone. */
export const isLive = (f: { deletedAt: string | null }): boolean => f.deletedAt === null;

/** The user's local day 'YYYY-MM-DD' of a fact. */
export const dayOf = (f: LoggedFact): string => localDay(f.at, f.offsetMin);

/** The time of a fact in milliseconds, for comparing and sorting. */
export const msOf = (f: { at: string }): number => Date.parse(f.at);
