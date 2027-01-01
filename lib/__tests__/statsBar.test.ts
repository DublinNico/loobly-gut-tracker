// Tests for lib/statsBar.ts: the streak and XP pills at the top of Today stay
// on one line and never get cut off, whatever the phone's width and font size.
import { describe, expect, it } from '@jest/globals';

import { pillFontLimit } from '@/lib/statsBar';
import { typeScale } from '@/theme';

// Nunito ExtraBold's letter widths, as a share of the text size.
const REAL: Record<string, number> = { ' ': 0.27, '–': 0.5, X: 0.68, P: 0.65, d: 0.58, a: 0.55, y: 0.52, s: 0.48 };
const width = (text: string, size: number) => [...text].reduce((sum, c) => sum + (REAL[c] ?? 0.6), 0) * size;
/** The room for text as Today leaves it: edges, padding, lines, flame, gaps and the switch taken off. */
const roomOn = (screen: number) => screen - 182;

const PILLS: [string, string][] = [
  ['–', '– XP'],
  ['1 day', '10 XP'],
  ['6 days', '240 XP'],
  ['365 days', '99990 XP'],
];

describe('pillFontLimit', () => {
  it.each([320, 360, 412])('TC-FR13-09 both fit on one line on a %i dp phone, at every font size', (screen) => {
    for (const texts of PILLS) {
      const limit = pillFontLimit(texts, roomOn(screen));
      for (const fontScale of [0.85, 1, 1.3, 2, 3]) {
        const size = typeScale.small.fontSize * Math.min(fontScale, limit);
        expect(width(texts[0], size) + width(texts[1], size)).toBeLessThanOrEqual(roomOn(screen));
      }
    }
  });

  it('TC-FR13-09 a larger font still makes them larger, up to the full line', () => {
    expect(pillFontLimit(['6 days', '240 XP'], roomOn(412))).toBeGreaterThan(1.5);
  });

  it('TC-FR13-09 never smaller than normal, even with numbers too long for the line', () => {
    expect(pillFontLimit(['99999 days', '9999999999999 XP'], roomOn(320))).toBe(1);
  });
});
