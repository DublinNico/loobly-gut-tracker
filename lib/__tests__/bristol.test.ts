// Unit tests for the Bristol scale (lib/bristol.ts).
// Boundary value analysis (BVA): test each side of every zone border, where an
// off-by-one mistake (< vs <=) would show up: 2|3, 4|5 and 5|6, plus the ends.
import { describe, expect, it } from '@jest/globals';

import { BRISTOL_TYPES, bristolLabel, zoneOf } from '@/lib/bristol';
import { makeT } from '@/lib/i18n/translate';
import type { BristolType } from '@/lib/stool';

describe('zoneOf', () => {
  it.each<[BristolType, string]>([
    [1, 'constipated'], // lowest edge
    [2, 'constipated'], // 2|3 border, left side
    [3, 'healthy'], //     2|3 border, right side
    [4, 'healthy'], //     4|5 border, left side
    [5, 'soft'], //        4|5 and 5|6 borders
    [6, 'diarrhoea'], //   5|6 border, right side
    [7, 'diarrhoea'], //   highest edge
  ])('TC-FR01-01 type %i is %s', (type, zone) => {
    expect(zoneOf(type)).toBe(zone);
  });
});

describe('BRISTOL_TYPES', () => {
  it('has all 7 types, in order, so the array index is type - 1', () => {
    expect(BRISTOL_TYPES.map((b) => b.type)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('bristolLabel gives the words for a type', () => {
    expect(bristolLabel(makeT('en'), 4)).toBe('Smooth and soft');
  });
});
