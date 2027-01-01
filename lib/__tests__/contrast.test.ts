// Tests for lib/contrast.ts, plus a check that every text colour the app is
// allowed to use is readable on its background (WCAG AA: at least 4.5:1).
import { describe, expect, it } from '@jest/globals';

import { palettes, toneLabels, type ColorName, type ThemeMode } from '../../theme';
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
const textPairs: [text: ColorName, background: ColorName][] = [
  ['text', 'page'],
  ['text', 'card'],
  ['muted', 'page'],
  ['muted', 'card'],
  ['text', 'selected'], // a picked row, chip, day or tab
  ['muted', 'selected'], // History: a picked day outside the month
  ['text', 'roundButton'], // also a card while it's pressed
  ['muted', 'roundButton'],
  ['text', 'secondPressed'],
  ['onMain', 'main'],
  ['onMain', 'mainPressed'],
  ['text', 'second'],
  ['brickText', 'page'], // errors
  ['brickText', 'card'],
  ['brickText', 'brickTint'], // the GP card, and Blood or Black when picked
  ['onBrick', 'brick'],
  ['onColour', 'mint'],
  ['onColour', 'gold'],
  ['onColour', 'blue'],
  ['mintLabelText', 'white'], // "Healthy" on a picked row
  ['onColour', 'introBlue'],
  ...Object.values(toneLabels).map((t): [ColorName, ColorName] => [t.text, t.background]),
];

const MODES: ThemeMode[] = ['light', 'dark'];
describe.each(MODES)('TC-EN02-02 text contrast in %s mode (WCAG AA, >= 4.5:1)', (mode) => {
  it.each(textPairs)('%s on %s', (text, background) => {
    expect(contrastRatio(palettes[mode][text], palettes[mode][background])).toBeGreaterThanOrEqual(4.5);
  });

  // Icons, outlines and marks: at least 3:1 (WCAG 1.4.11).
  it.each<[ColorName, ColorName]>([
    ['selectedEdge', 'page'],
    ['selectedEdge', 'card'],
    ['goldIcon', 'card'],
    ['blueIcon', 'card'],
    ['brick', 'card'],
    ['stoolIcon', 'card'],
    ['stoolIcon', 'page'], // History's marks
    ['heartburnIcon', 'card'],
    ['heartburnIcon', 'page'],
    // History's five marks on the picked day (and the picked "How bad?" flame).
    ['stoolIcon', 'selected'],
    ['goldIcon', 'selected'],
    ['heartburnIcon', 'selected'],
    ['selectedEdge', 'selected'],
    ['blueIcon', 'selected'],
    ['stool', 'pictureBox'],
  ])('TC-EN02-03 %s drawn on %s', (drawing, background) => {
    expect(contrastRatio(palettes[mode][drawing], palettes[mode][background])).toBeGreaterThanOrEqual(3);
  });
});
