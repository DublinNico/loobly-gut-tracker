// Tests for lib/contrast.ts, plus a check that every text colour the app is
// allowed to use is readable on its background (WCAG AA: at least 4.5:1).
import { describe, expect, it } from '@jest/globals';

import { palettes, type ColorName, type ThemeMode } from '../../theme';
import { contrastRatio, hexToRgb, relativeLuminance } from '../contrast';

describe('hexToRgb', () => {
  it('converts #RRGGBB to numbers', () => {
    expect(hexToRgb('#4E7A22')).toEqual([78, 122, 34]);
  });

  it('ignores letter case', () => {
    expect(hexToRgb('#4e7a22')).toEqual(hexToRgb('#4E7A22'));
  });

  it.each(['red', '#FFF', '', '4E7A22', '#GGGGGG', '#4E7A2299'])('throws on "%s"', (bad) => {
    expect(() => hexToRgb(bad)).toThrow();
  });
});

describe('relativeLuminance', () => {
  it('is 0 for black and 1 for white', () => {
    expect(relativeLuminance('#000000')).toBe(0);
    expect(relativeLuminance('#FFFFFF')).toBe(1);
  });
});

describe('contrastRatio', () => {
  it('is 21 for black on white (the maximum)', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21);
  });

  it('is 1 for a colour on itself (the minimum)', () => {
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBe(1);
  });

  it('gives the same answer whichever order the colours are in', () => {
    expect(contrastRatio('#0C0B06', '#9FD1C9')).toBe(contrastRatio('#9FD1C9', '#0C0B06'));
  });
});

// Every text-on-background pair the app is allowed to use, in light AND dark.
// Add a row here whenever a new pair appears in the UI.
const TOPS: ColorName[] = ['topToday', 'topStool', 'topSaved', 'topMeal', 'topHeartburn', 'topCheckIn', 'topMedicines'];
const textPairs: [text: ColorName, background: ColorName][] = [
  ['text', 'page'],
  ['muted', 'page'],
  ...TOPS.map((top): [ColorName, ColorName] => ['text', top]), // never muted there: too faint
  ['text', 'topPill'],
  ['text', 'selected'], // a picked chip, or Week / Month
  ['text', 'quiet'], // the text field, an unpicked stress level, a day with no stool
  ['muted', 'quiet'], // its placeholder
  ['text', 'track'],
  ['text', 'soft'], // the History panel, and small buttons
  ['muted', 'soft'],
  ['text', 'softPressed'],
  ['text', 'raised'], // pop-ups
  ['muted', 'raised'],
  ['tab', 'raised'],
  ['tabOpen', 'raised'],
  ['tabOpen', 'quiet'], // a tab under a finger
  ['onMain', 'main'],
  ['onMain', 'mainPressed'],
  ['brickText', 'page'], // errors
  ['brickText', 'soft'], // errors on the History panel
  ['brickText', 'raised'],
  ['brickText', 'brickTint'], // the GP card, and Blood or Black when picked
  ['onBrick', 'brick'],
  ...(['healthy', 'hard', 'loose', 'dayHealthy', 'dayHard', 'dayLoose', 'meals', 'water', 'yellow', 'mood'] as const).map(
    (colour): [ColorName, ColorName] => ['onColour', colour],
  ),
];

/** What you see where a see-through colour, "rgba(r, g, b, a)", lies over a solid one. */
function over(rgba: string, solid: string): string {
  const [r, g, b, a] = rgba.match(/[\d.]+/g)!.map(Number);
  const under = hexToRgb(solid);
  return `#${[r, g, b].map((c, i) => Math.round(c * a + under[i] * (1 - a)).toString(16).padStart(2, '0')).join('')}`;
}

const MODES: ThemeMode[] = ['light', 'dark'];
describe.each(MODES)('TC-EN02-02 text contrast in %s mode (WCAG AA, >= 4.5:1)', (mode) => {
  const colors = palettes[mode];

  it.each(textPairs)('%s on %s', (text, background) => {
    expect(contrastRatio(colors[text], colors[background])).toBeGreaterThanOrEqual(4.5);
  });

  // Icons, outlines and marks: at least 3:1 (WCAG 1.4.11).
  it.each<[ColorName, ColorName]>([
    ['selectedEdge', 'page'],
    ['selectedEdge', 'selected'],
    ...TOPS.map((top): [ColorName, ColorName] => ['selectedEdge', top]), // a picked picture
    ['topPillFlame', 'topPill'],
    ['stool', 'page'], // a day's log, and a picked stool tile
    ['muted', 'page'], // the dots on a row
    ['muted', 'soft'],
    ['brick', 'page'], // the warning triangle, and the 112 / 999 sign
    ['brick', 'soft'],
    ['flame', 'page'],
  ])('TC-EN02-03 %s drawn on %s', (drawing, background) => {
    expect(contrastRatio(colors[drawing], colors[background])).toBeGreaterThanOrEqual(3);
  });

  it('TC-EN02-03 the small stool drawings show on a see-through tile', () => {
    expect(contrastRatio(colors.stoolOnTile, over(colors.tile, colors.topStool))).toBeGreaterThanOrEqual(3);
  });
});
