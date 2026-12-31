// The numbers at the top of Today always fit on one line (FR-13).
import { describe, expect, it } from '@jest/globals';

import { fitStatsBar } from '@/lib/statsBar';
import { typeScale } from '@/theme';

// The real Nunito Black letter widths (from the font file), to check the fit against.
const REAL: Record<string, number> = { ' ': 0.286, '.': 0.272, '–': 0.5, X: 0.698, P: 0.676, L: 0.585, m: 0.902, l: 0.348 };
const width = (text: string, size: number) => [...text].reduce((sum, c) => sum + (REAL[c] ?? 0.6), 0) * size;
/** The bar's room for text: the screen without its edges (40), three icons with gaps (84) and two gaps (16). */
const roomOn = (screen: number) => screen - 140;

const BARS: [string, string, string][] = [
  ['–', '– XP', '–'],
  ['0', '0 XP', '0 ml'],
  ['5', '240 XP', '1.25 L'],
  ['30', '1500 XP', '750 ml'],
  ['365', '99990 XP', '11.75 L'],
];

describe('fitStatsBar', () => {
  it.each([320, 360, 412])('TC-FR13-09 all three fit on one line on a %i dp phone, at every font size', (screen) => {
    for (const texts of BARS) {
      for (const fontScale of [0.85, 1, 1.15, 1.3, 1.5, 2, 3]) {
        const fit = fitStatsBar(texts, roomOn(screen), fontScale);
        const size = typeScale[fit.variant].fontSize * Math.min(fontScale, fit.maxFontSizeMultiplier);
        const [left, middle, right] = texts.map((t) => width(t, size));
        const needed = fit.centred ? 2 * Math.max(left, right) + middle : left + middle + right;
        expect(needed).toBeLessThanOrEqual(roomOn(screen));
      }
    }
  });

  it('TC-FR13-09 normal font on the reference phone: the full title size, with XP centred', () => {
    for (const texts of BARS.slice(0, 4)) {
      expect(fitStatsBar(texts, roomOn(412), 1)).toMatchObject({ variant: 'title', centred: true });
    }
  });

  it('TC-FR13-09 a larger font still makes them larger, up to the full line', () => {
    const { maxFontSizeMultiplier } = fitStatsBar(['5', '240 XP', '1.25 L'], roomOn(412), 2);
    expect(maxFontSizeMultiplier).toBeGreaterThan(1.3);
  });

  it('TC-FR13-09 numbers too long for the title size use the body size, never below it', () => {
    expect(fitStatsBar(['365', '99990 XP', '11.75 L'], roomOn(320), 1).variant).toBe('body');
    expect(fitStatsBar(['9999', '9999999999 XP', '99.75 L'], roomOn(320), 1).maxFontSizeMultiplier).toBe(1);
  });
});
