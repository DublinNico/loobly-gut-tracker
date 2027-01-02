// =============================================================================
// lib/todayCircles.ts: the words under Today's four round buttons, and how full
// each ring is (pure logic)
// -----------------------------------------------------------------------------
// Numbers come only from the user's own logs. Unlogged is never "None": only a
// "No heartburn" log says that. Anything that couldn't be read says "Not loaded".
// =============================================================================
import { moodLabel, type Mood } from '@/lib/checkIn';
import type { T } from '@/lib/i18n/translate';
import { progressFraction } from '@/lib/progress';
import type { Severity } from '@/lib/reflux';
import { MEALS_GOAL } from '@/lib/today';
import { formatGlasses, glassCount } from '@/lib/water';

/** `part` = how much of the ring is filled, 0 to 1. */
export type CircleText = { value: string; part: number };

const notLoaded = (t: T): CircleText => ({ value: t('circles.notLoaded'), part: 0 });
const notLogged = (t: T): CircleText => ({ value: t('circles.notLogged'), part: 0 });

/** 2 -> "2 of 3". null = couldn't be read (here and below). O(1). */
export function mealsCircle(t: T, count: number | null): CircleText {
  return count === null ? notLoaded(t) : { value: t('circles.of', { value: count, goal: MEALS_GOAL }), part: progressFraction(count, MEALS_GOAL) };
}

/** 1250 of 2000 ml -> "5 of 8" glasses. The goal not known: just the amount, and an empty ring. O(1). */
export function waterCircle(t: T, ml: number | null, goalMl: number | null): CircleText {
  if (ml === null) return notLoaded(t);
  if (goalMl === null) return { value: formatGlasses(t, ml), part: 0 };
  return { value: t('circles.of', { value: glassCount(ml), goal: glassCount(goalMl) }), part: progressFraction(ml, goalMl) };
}

/** Today's heartburn logs by severity (0 = a "No heartburn" log). No goal, so an empty ring. O(n). */
export function heartburnCircle(t: T, severities: readonly Severity[] | null): CircleText {
  if (severities === null) return notLoaded(t);
  if (severities.length === 0) return notLogged(t);
  const episodes = severities.filter((s) => s > 0).length;
  if (episodes === 0) return { value: t('circles.noneToday'), part: 0 };
  return { value: t('circles.times', { count: episodes }), part: 0 };
}

/** Today's mood; null = no check-in yet, undefined = couldn't be read. O(1). */
export function moodCircle(t: T, mood: Mood | null | undefined): CircleText {
  if (mood === undefined) return notLoaded(t);
  return mood === null ? notLogged(t) : { value: moodLabel(t, mood), part: 1 };
}

/** For TalkBack: "Log a meal, 2 of 3", or "Log a meal, not logged". O(1). */
export function circleLabel(t: T, action: string, { value }: CircleText): string {
  const missing = value === t('circles.notLoaded') || value === t('circles.notLogged');
  return t('circles.spoken', { action, value: missing ? value.toLowerCase() : value });
}
