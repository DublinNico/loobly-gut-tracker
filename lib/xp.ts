// Pure logic: XP, the points for logging (Stage 8, FR-13 #17).
//
// 10 XP for each stool, meal, heartburn log ("No heartburn" and "Tried,
// nothing passed" too) and check-in. Water gives 10 XP once per DAY, not per
// glass, so the app never rewards drinking more and more.
//
// The total isn't stored: it's worked out from the live logs, so Undo and
// Delete take their XP back, and changing an entry earns nothing extra.

export const XP_PER_LOG = 10;

/** How many live logs there are of each kind, ever. Water counts days, not glasses. */
export type LogCounts = {
  stools: number;
  meals: number;
  heartburn: number;
  checkIns: number;
  waterDays: number;
};

/** All the XP earned so far. O(1). */
export function totalXp(counts: LogCounts): number {
  return (counts.stools + counts.meals + counts.heartburn + counts.checkIns + counts.waterDays) * XP_PER_LOG;
}
