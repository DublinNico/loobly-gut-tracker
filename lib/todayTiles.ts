// =============================================================================
// lib/todayTiles.ts: the big value and unit on each Today tile (pure logic)
// -----------------------------------------------------------------------------
// Numbers come only from the user's own logs. Unlogged is never "None": only a
// "No heartburn" log says that. Anything that couldn't be read shows "–".
// =============================================================================
import { MOOD_LABEL, type Mood } from '@/lib/checkIn';
import type { Severity } from '@/lib/reflux';
import { MEALS_GOAL } from '@/lib/today';
import { formatWater } from '@/lib/water';

export type TileText = { value: string; unit: string };

const NOT_LOADED: TileText = { value: '–', unit: 'not loaded' };
const NOT_LOGGED: TileText = { value: '–', unit: 'not logged' };

/** 2 -> "2", "of 3". null = couldn't be read (here and below). O(1). */
export function mealsTile(count: number | null): TileText {
  return count === null ? NOT_LOADED : { value: String(count), unit: `of ${MEALS_GOAL}` };
}

/** 750 -> "750", "ml"; 1250 -> "1.25", "litres". O(1). */
export function waterTile(ml: number | null): TileText {
  if (ml === null) return NOT_LOADED;
  const [value, unit] = formatWater(ml).split(' ');
  return { value, unit: unit === 'ml' ? 'ml' : value === '1' ? 'litre' : 'litres' };
}

/** Today's heartburn logs by severity (0 = a "No heartburn" log). O(n). */
export function heartburnTile(severities: readonly Severity[] | null): TileText {
  if (severities === null) return NOT_LOADED;
  if (severities.length === 0) return NOT_LOGGED;
  const episodes = severities.filter((s) => s > 0).length;
  if (episodes === 0) return { value: 'None', unit: 'today' };
  return { value: String(episodes), unit: episodes === 1 ? 'time today' : 'times today' };
}

/** Today's mood; null = no check-in yet, undefined = couldn't be read. O(1). */
export function moodTile(mood: Mood | null | undefined): TileText {
  if (mood === undefined) return NOT_LOADED;
  return mood === null ? NOT_LOGGED : { value: MOOD_LABEL[mood], unit: 'checked in' };
}

/** For TalkBack: "Log a meal, 2 of 3", or "Log a meal, not logged". O(1). */
export function tileLabel(action: string, { value, unit }: TileText): string {
  return `${action}, ${value === '–' ? unit : `${value} ${unit}`}`;
}
