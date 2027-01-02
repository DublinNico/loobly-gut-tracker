// =============================================================================
// lib/todaySentence.ts: what Gus says at the top of Today (pure logic)
// -----------------------------------------------------------------------------
// One full sentence that names what's left of the four daily goals. It uses only
// the user's own logs, and never guesses: if something couldn't be read, it says so.
// =============================================================================
import { joinList, type T } from '@/lib/i18n/translate';
import type { GoalRow } from '@/lib/today';

/** One goal that isn't done yet, in words: "two meals", "some water". O(1). */
function left(t: T, { key, value, max }: GoalRow): string {
  if (key !== 'meals') return t(`sentence.${key}`);
  return t(`sentence.meals${(max - (value ?? 0)) as 1 | 2 | 3}`); // the goal is 3 meals, and this one is open
}

/**
 * `goals` = today's goals (lib/today.ts), or null if the log couldn't be read.
 * `anyLog` = anything at all logged today, heartburn and water included.
 * `allRead` = false when a kind of log is missing that has no goal (heartburn).
 * O(1): there are four goals.
 */
export function todaySentence(t: T, goals: readonly GoalRow[] | null, anyLog: boolean, allRead = true): string {
  if (goals === null || !allRead || goals.some((g) => g.value === null)) return t('sentence.notLoaded');
  if (!anyLog) return t('sentence.nothing');
  const open = goals.filter((g) => !g.done);
  if (open.length === 0) return t('sentence.allDone');
  // Naming all four would fill the screen.
  if (open.length === goals.length) return t('sentence.allOpen');
  return t('sentence.left', { what: joinList(t, open.map((goal) => left(t, goal))) });
}
