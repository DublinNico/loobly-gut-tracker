// Unit tests for lib/progress.ts.
// Technique: boundary value analysis — test the edges (0, exactly full, over
// full, negative, zero max, bad numbers) where bugs usually hide.
import { describe, expect, it } from '@jest/globals';

import { progressFraction } from '../progress';

describe('progressFraction', () => {
  // `it.each` runs the same test once per row: [value, max, expected].
  it.each([
    [0, 4, 0], // nothing done yet -> empty
    [2, 4, 0.5], // halfway
    [4, 4, 1], // exactly full
    [1.2, 2, 0.6], // decimals work (water in litres)
  ])('%d of %d is %d', (value, max, expected) => {
    expect(progressFraction(value, max)).toBeCloseTo(expected);
  });

  it('never goes above 1 when the goal is beaten', () => {
    expect(progressFraction(5, 4)).toBe(1);
  });

  it('never goes below 0 for a negative value', () => {
    expect(progressFraction(-1, 4)).toBe(0);
  });

  it.each([0, -3])('returns 0 when max is %d (no goal set)', (max) => {
    expect(progressFraction(1, max)).toBe(0);
  });

  it.each([
    [Number.NaN, 4],
    [1, Number.NaN],
    [Number.POSITIVE_INFINITY, 4],
    [1, Number.POSITIVE_INFINITY],
  ])('returns 0 for bad numbers (%d of %d)', (value, max) => {
    expect(progressFraction(value, max)).toBe(0);
  });
});
