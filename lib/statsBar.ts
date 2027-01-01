// Pure logic: how large the streak and XP at the top of Today can get (FR-13).
//
// Each pill stays on one line. They follow the phone's font size setting until
// together they fill the line, and stop growing there: nothing is cut off.
//
// The widths below are Nunito ExtraBold's own letter widths, as a share of the
// text size, rounded up a little.

import { typeScale } from '@/theme';

const LETTER_WIDTH: Record<string, number> = { ' ': 0.29, '–': 0.5, X: 0.7, P: 0.68, s: 0.5 };
/** Digits, and the letters of "day". */
const OTHER_WIDTH = 0.61;
/** A little spare room, so rounding on the phone never fills the line completely. */
const SPARE = 1.06;

/** About how wide `text` is at size 1. O(n) for n letters. */
function textWidth(text: string): number {
  return [...text].reduce((sum, letter) => sum + (LETTER_WIDTH[letter] ?? OTHER_WIDTH), 0) * SPARE;
}

/**
 * How far the phone's font size setting may enlarge the pills' text (never below
 * 1). `room` = the width left for the texts: the line without icons, padding and gaps.
 */
export function pillFontLimit(texts: readonly string[], room: number): number {
  const needed = texts.reduce((sum, t) => sum + textWidth(t), 0) * typeScale.small.fontSize;
  return Math.max(1, room / needed);
}
