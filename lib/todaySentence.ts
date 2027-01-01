// =============================================================================
// lib/todaySentence.ts: what Gus says at the top of Today (pure logic)
// -----------------------------------------------------------------------------
// One full sentence that names what's left of the four daily goals. It uses only
// the user's own logs, and never guesses: if something couldn't be read, it says so.
// =============================================================================
import type { GoalRow } from '@/lib/today';

const COUNT = ['no', 'one', 'two', 'three', 'four', 'five'];

/** One goal that isn't done yet, in words: "two meals", "some water". O(1). */
function left({ key, value, max }: GoalRow): string {
  if (key === 'stool') return 'a stool';
  if (key === 'water') return 'some water';
  if (key === 'mood') return 'a mood check-in';
  const meals = max - (value ?? 0);
  return `${COUNT[meals] ?? meals} ${meals === 1 ? 'meal' : 'meals'}`;
}

/** ["a", "b", "c"] -> "a, b and c". O(n). */
function list(words: readonly string[]): string {
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

/**
 * `goals` = today's goals (lib/today.ts), or null if the log couldn't be read.
 * `anyLog` = anything at all logged today, heartburn and water included.
 * `allRead` = false when a kind of log is missing that has no goal (heartburn).
 * O(1): there are four goals.
 */
export function todaySentence(goals: readonly GoalRow[] | null, anyLog: boolean, allRead = true): string {
  if (goals === null || !allRead || goals.some((g) => g.value === null)) return "Some of today's log couldn't be loaded.";
  if (!anyLog) return 'Nothing is logged yet today. What comes first?';
  const open = goals.filter((g) => !g.done);
  if (open.length === 0) return "You've done all four goals today. Nice work!";
  // Naming all four would fill the screen.
  if (open.length === goals.length) return "You've made a start. All four goals are still open.";
  return `You have ${list(open.map(left))} left today.`;
}
