// =============================================================================
// lib/todayCircles.ts: the words under Today's four round buttons, and how full
// each ring is (pure logic)
// -----------------------------------------------------------------------------
// Numbers come only from the user's own logs. Unlogged is never "None": only a
// "No heartburn" log says that. Anything that couldn't be read says "Not loaded".
// =============================================================================
import { MOOD_LABEL, type Mood } from '@/lib/checkIn';
import { progressFraction } from '@/lib/progress';
import type { Severity } from '@/lib/reflux';
import { MEALS_GOAL } from '@/lib/today';
import { formatGlasses, glassCount } from '@/lib/water';

/** `part` = how much of the ring is filled, 0 to 1. */
export type CircleText = { value: string; part: number };

const NOT_LOADED: CircleText = { value: 'Not loaded', part: 0 };
const NOT_LOGGED: CircleText = { value: 'Not logged', part: 0 };

/** 2 -> "2 of 3". null = couldn't be read (here and below). O(1). */
export function mealsCircle(count: number | null): CircleText {
  return count === null ? NOT_LOADED : { value: `${count} of ${MEALS_GOAL}`, part: progressFraction(count, MEALS_GOAL) };
}

/** 1250 of 2000 ml -> "5 of 8" glasses. The goal not known: just the amount, and an empty ring. O(1). */
export function waterCircle(ml: number | null, goalMl: number | null): CircleText {
  if (ml === null) return NOT_LOADED;
  if (goalMl === null) return { value: formatGlasses(ml), part: 0 };
  return { value: `${glassCount(ml)} of ${glassCount(goalMl)}`, part: progressFraction(ml, goalMl) };
}

/** Today's heartburn logs by severity (0 = a "No heartburn" log). No goal, so an empty ring. O(n). */
export function heartburnCircle(severities: readonly Severity[] | null): CircleText {
  if (severities === null) return NOT_LOADED;
  if (severities.length === 0) return NOT_LOGGED;
  const episodes = severities.filter((s) => s > 0).length;
  if (episodes === 0) return { value: 'None today', part: 0 };
  return { value: episodes === 1 ? '1 time' : `${episodes} times`, part: 0 };
}

/** Today's mood; null = no check-in yet, undefined = couldn't be read. O(1). */
export function moodCircle(mood: Mood | null | undefined): CircleText {
  if (mood === undefined) return NOT_LOADED;
  return mood === null ? NOT_LOGGED : { value: MOOD_LABEL[mood], part: 1 };
}

/** For TalkBack: "Log a meal, 2 of 3", or "Log a meal, not logged". O(1). */
export function circleLabel(action: string, { value }: CircleText): string {
  return `${action}, ${value.startsWith('Not ') ? value.toLowerCase() : value}`;
}
