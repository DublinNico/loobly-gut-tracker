// =============================================================================
// lib/progress.ts — how full a progress bar should be
// -----------------------------------------------------------------------------
// Pure logic: no React, no database. That makes it easy to unit test
// (see lib/__tests__/progress.test.ts).
// =============================================================================

/**
 * Turns "value out of max" into a fraction from 0 to 1.
 *
 * Examples: 2 of 4 meals -> 0.5, 1.2 of 2 litres -> 0.6.
 *
 * It never returns anything outside 0…1, so a bar can't overflow its track:
 * - value bigger than max (5 of 4 glasses) -> 1 (full)
 * - negative value -> 0 (empty)
 * - max of 0 or less (a goal that isn't set) -> 0, instead of dividing by zero
 * - NaN or Infinity (bad data) -> 0
 *
 * Time O(1), space O(1).
 */
export function progressFraction(value: number, max: number): number {
  // Number.isFinite is false for NaN, Infinity and -Infinity.
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) {
    return 0;
  }
  // Clamp: Math.max(0, …) stops it going below 0, Math.min(1, …) above 1.
  return Math.min(1, Math.max(0, value / max));
}
