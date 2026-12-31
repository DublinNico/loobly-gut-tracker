// Pure logic: how big the numbers at the top of Today can be (FR-13).
//
// Streak, XP and water always share ONE line, and always one size, so they stay
// lined up. They follow the phone's font size setting until the line is full,
// and stop growing there. Nothing wraps and nothing is cut off.
//
// The widths below are Nunito Black's own letter widths, as a share of the text
// size (a digit is 0.6 of it), rounded up a little.

import { typeScale } from '@/theme';

const LETTER_WIDTH: Record<string, number> = { ' ': 0.29, '.': 0.28, '–': 0.5, X: 0.7, P: 0.68, L: 0.59, m: 0.91, l: 0.35 };
/** Digits, and anything not listed above. */
const DIGIT_WIDTH = 0.6;
/** A little spare room, so rounding on the phone never fills the line completely. */
const SPARE = 1.04;

/** About how wide `text` is at size 1. O(n) for n letters. */
function textWidth(text: string): number {
  return [...text].reduce((sum, letter) => sum + (LETTER_WIDTH[letter] ?? DIGIT_WIDTH), 0) * SPARE;
}

export type StatsBarFit = {
  /** The text size for all three: 'title', or 'body' when title can't fit. */
  variant: 'title' | 'body';
  /** How far the phone's font size setting may enlarge them (never below 1). */
  maxFontSizeMultiplier: number;
  /** True when XP can sit exactly in the middle; otherwise the spare room is shared out. */
  centred: boolean;
};

/**
 * Fits [streak, XP, water] on one line.
 * `room` = the width left for the three texts (the bar without icons and gaps);
 * `fontScale` = the phone's font size setting (1 = normal).
 */
export function fitStatsBar(texts: readonly [string, string, string], room: number, fontScale: number): StatsBarFit {
  const [left, middle, right] = texts.map(textWidth);
  // The largest text size at which all three fit side by side.
  const largest = room / (left + middle + right);
  const variant = largest >= typeScale.title.fontSize ? 'title' : 'body';
  const size = typeScale[variant].fontSize;
  const maxFontSizeMultiplier = Math.max(1, largest / size);
  // Centring XP needs both sides to be as wide as the wider one.
  const drawn = size * Math.min(fontScale, maxFontSizeMultiplier);
  const centred = drawn * (2 * Math.max(left, right) + middle) <= room;
  return { variant, maxFontSizeMultiplier, centred };
}
