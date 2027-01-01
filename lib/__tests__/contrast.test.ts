// Tests for lib/contrast.ts, plus a check that every text colour the app is
// allowed to use is readable on its background (WCAG AA: at least 4.5:1).
import { describe, expect, it } from '@jest/globals';

import { buttonVariants, colors, tones, type ColorName } from '../../theme';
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
    expect(contrastRatio(colors.ink, colors.bg)).toBe(contrastRatio(colors.bg, colors.ink));
  });
});

// Every text-on-background pair the app is allowed to use.
// Add a row here whenever a new pair appears in the UI.
const textPairs: [text: ColorName, background: ColorName][] = [
  ['ink', 'bg'],
  ['ink', 'card'],
  ['ink', 'track'],
  ['muted', 'bg'],
  ['muted', 'card'],
  ['muted', 'track'],
  ['ink', 'oliveTint'],
  ['ink', 'terracottaTint'],
  ['ink', 'tealTint'],
  // #53: the water goal row while pressed (tealTint): its number and "Set your water goal".
  ['muted', 'tealTint'],
  ['tealShadow', 'tealTint'],
  ['ink', 'berryTint'],
  ['ink', 'brickTint'],
  ['ink', 'mustardTint'],
  ['white', 'olive'],
  ['white', 'oliveShadow'],
  ['white', 'teal'],
  ['white', 'berry'],
  ['white', 'brick'],
  ['ink', 'oliveLight'],
  ['ink', 'terracotta'],
  ['ink', 'mustard'],
  ['olive', 'bg'],
  ['olive', 'card'],
  ['berry', 'card'],
  ['terracottaText', 'terracottaTint'],
  ['berryText', 'berryTint'],
  ['brickText', 'brickTint'],
  ['mustardText', 'mustardTint'],
  ['mustardText', 'bg'], // the severity word beside "How bad?" on Log heartburn
  // Stage 3 (PR #42 review): zone labels on unselected Bristol rows (white),
  // the Saved heading, and red error text on the page background.
  ['terracottaText', 'card'],
  ['tealShadow', 'card'],
  ['oliveShadow', 'bg'],
  ['brickText', 'bg'],
  // Stage 7: the − on the + Glass of water tile (Today's tiles use the button pairs above),
  // and the stats bar numbers on the page background.
  ['white', 'tealShadow'],
  ['terracottaText', 'bg'],
  ['berryText', 'bg'],
  ['tealShadow', 'bg'],
  // Stage 8: the XP EARNED number on Saved (its streak number is terracottaText on card, above).
  ['berryText', 'card'],
  // Stage 9a: History's chosen day: today's number, and a day outside the month.
  ['olive', 'oliveTint'],
  ['muted', 'oliveTint'],
];

describe('theme text contrast (WCAG AA, >= 4.5:1)', () => {
  it.each(textPairs)('%s on %s', (text, background) => {
    expect(contrastRatio(colors[text], colors[background])).toBeGreaterThanOrEqual(4.5);
  });
});

// These rows are built FROM theme.ts, so adding a button variant or chip tone
// automatically adds its check. Object.entries turns { olive: {...} } into
// [['olive', {...}], ...] so it.each can loop over it.
describe('TC-EN02-02 every ChunkyButton variant is readable', () => {
  it.each(Object.entries(buttonVariants))('%s button', (_name, v) => {
    expect(contrastRatio(colors[v.text], colors[v.bg])).toBeGreaterThanOrEqual(4.5);
  });
});

describe('TC-EN02-03 every selected Chip tone is readable', () => {
  it.each(Object.entries(tones))('%s chip', (_name, t) => {
    expect(contrastRatio(colors[t.text], colors[t.tint])).toBeGreaterThanOrEqual(4.5);
  });
});
