// =============================================================================
// lib/layout.ts: when things fit side by side (pure logic)
// -----------------------------------------------------------------------------
// Text grows with the phone's font size setting, and is never cut off. These
// answer "is there still room?", so a screen can put things under each other.
// =============================================================================
import { screenEdge, spacing } from '@/theme';

/** Above this font size setting, two big buttons no longer fit side by side. */
export const STACK_ABOVE_FONT_SCALE = 1.3;
/** Above this one, Today's tiles get a line each. */
const ONE_COLUMN_ABOVE = 1.6;

export const TILE_PADDING = spacing.md;
export const TILE_ICON = 22;
/** The round + on a tile, as drawn (the whole tile is the button). */
export const TILE_ROUND = 32;
/** "Heartburn", the longest tile name, in the body size at normal font size. */
const LONGEST_NAME = 76;

export const tilesInOneColumn = (fontScale: number): boolean => fontScale > ONE_COLUMN_ABOVE;

/** Does a tile's name fit between its icon and its +? If not, it goes underneath. O(1). */
export function tileNameFits(windowWidth: number, fontScale: number): boolean {
  const row = windowWidth - 2 * screenEdge;
  const tile = tilesInOneColumn(fontScale) ? row : (row - spacing.gap) / 2;
  const room = tile - 2 * TILE_PADDING - TILE_ICON - TILE_ROUND - 2 * spacing.xs;
  return room >= LONGEST_NAME * fontScale;
}

/** "Medicines", the longest tab name, at normal font size. */
const LONGEST_TAB = 58;

/** Do the words fit under the tab icons? If not, the tabs show icons only. O(1). */
export function tabNamesFit(tabWidth: number, fontScale: number): boolean {
  return tabWidth >= LONGEST_TAB * fontScale;
}
