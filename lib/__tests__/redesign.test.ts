// Tests for the redesign's pure logic: appearance, layout, tiles and the ring.
import { describe, expect, it } from '@jest/globals';

import { parseChoice, resolveMode } from '@/lib/appearance';
import { tabNamesFit, tileNameFits, tilesInOneColumn } from '@/lib/layout';
import { ringArcs } from '@/lib/ring';
import { heartburnTile, mealsTile, moodTile, tileLabel, waterTile } from '@/lib/todayTiles';
import { innerRadius, palettes } from '@/theme';

describe('appearance', () => {
  it('TC-EN02-08 a saved choice is used; nothing, or anything unexpected, means match the phone', () => {
    expect(parseChoice('light')).toBe('light');
    expect(parseChoice('dark')).toBe('dark');
    for (const saved of ['system', null, undefined, '', 'Dark', 'purple']) expect(parseChoice(saved)).toBe('system');
  });

  it.each([
    ['light', 'dark', 'light'],
    ['dark', 'light', 'dark'],
    ['system', 'light', 'light'],
    ['system', 'dark', 'dark'],
    ['system', null, 'light'],
    ['system', 'unspecified', 'light'],
  ] as const)('TC-EN02-08 choice %s on a %s phone shows %s', (choice, phone, mode) => {
    expect(resolveMode(choice, phone)).toBe(mode);
  });

  it('TC-EN02-08 both colour sets have the same names', () => {
    expect(Object.keys(palettes.dark).sort()).toEqual(Object.keys(palettes.light).sort());
  });
});

describe('innerRadius', () => {
  it('runs parallel to the outer corner, and never goes below 0', () => {
    expect(innerRadius(28, 10)).toBe(18);
    expect(innerRadius(12, 12)).toBe(0);
    expect(innerRadius(12, 20)).toBe(0);
  });
});

describe('what fits', () => {
  it("TC-FR13-12 Heartburn fits beside its icon on the reference phone; on a small one it goes underneath", () => {
    expect(tileNameFits(412, 1)).toBe(true);
    expect(tileNameFits(360, 1)).toBe(false);
    expect(tileNameFits(412, 1.3)).toBe(false);
  });

  it('TC-FR13-12 a very large font gives each tile its own line', () => {
    expect(tilesInOneColumn(1.6)).toBe(false);
    expect(tilesInOneColumn(1.7)).toBe(true);
  });

  it('TC-EN03-06 the tab names show while "Medicines" fits', () => {
    expect(tabNamesFit(76, 1)).toBe(true); // a 360 dp phone
    expect(tabNamesFit(76, 1.5)).toBe(false);
  });
});

describe("Today's tiles", () => {
  it('TC-FR13-12 meals', () => {
    expect(mealsTile(0)).toEqual({ value: '0', unit: 'of 3' });
    expect(mealsTile(4)).toEqual({ value: '4', unit: 'of 3' });
    expect(mealsTile(null)).toEqual({ value: '–', unit: 'not loaded' });
  });

  it.each([
    [0, '0', 'ml'],
    [750, '750', 'ml'],
    [1000, '1', 'litre'],
    [1250, '1.25', 'litres'],
    [2000, '2', 'litres'],
  ])('TC-FR13-12 %i ml of water shows %s %s', (ml, value, unit) => {
    expect(waterTile(ml)).toEqual({ value, unit });
  });

  it('TC-FR13-12 heartburn: unlogged is not "None"; only a "No heartburn" log is', () => {
    expect(heartburnTile([])).toEqual({ value: '–', unit: 'not logged' });
    expect(heartburnTile([0])).toEqual({ value: 'None', unit: 'today' });
    expect(heartburnTile([3])).toEqual({ value: '1', unit: 'time today' });
    expect(heartburnTile([3, 0, 5])).toEqual({ value: '2', unit: 'times today' });
    expect(heartburnTile(null)).toEqual({ value: '–', unit: 'not loaded' });
  });

  it('TC-FR13-12 mood', () => {
    expect(moodTile(4)).toEqual({ value: 'Good', unit: 'checked in' });
    expect(moodTile(null)).toEqual({ value: '–', unit: 'not logged' });
    expect(moodTile(undefined)).toEqual({ value: '–', unit: 'not loaded' });
  });

  it('TC-FR13-12 TalkBack hears the action, then the value (never a dash)', () => {
    expect(tileLabel('Log a meal', mealsTile(2))).toBe('Log a meal, 2 of 3');
    expect(tileLabel('Log heartburn', heartburnTile([]))).toBe('Log heartburn, not logged');
  });
});

describe('ringArcs', () => {
  it('TC-FR13-12 four equal parts, starting at the top, with a gap between them', () => {
    const arcs = ringArcs(4, 50, 40, 0);
    expect(arcs).toHaveLength(4);
    expect(arcs[0]).toBe('M50.00 10.00A40 40 0 0 1 90.00 50.00'); // top to right
    expect(arcs[3]).toBe('M10.00 50.00A40 40 0 0 1 50.00 10.00'); // left to top
    expect(ringArcs(4, 50, 40, 4)[0].startsWith('M50.00 10.00')).toBe(false);
  });
});
