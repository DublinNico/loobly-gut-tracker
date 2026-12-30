// Unit tests for lib/water.ts: how water amounts read (Stage 7, FR-05).
import { describe, expect, it } from '@jest/globals';

import {
  formatWater,
  GLASS_ML,
  needsWaterCheck,
  REMOVE_LAST_GLASS,
  removeAllWaterMessage,
  waterChangeText,
  waterCheckMessage,
  waterButtonLabel,
  waterTodayText,
} from '@/lib/water';

describe('formatWater', () => {
  // BVA around the ml / litre switch at 1000, plus the glass and the max.
  it.each([
    [0, '0 ml'],
    [250, '250 ml'],
    [999, '999 ml'],
    [1000, '1 L'],
    [1250, '1.25 L'],
    [1500, '1.5 L'],
    [2000, '2 L'],
    [3333, '3.33 L'],
  ])('TC-FR05-06 %i ml reads "%s"', (ml, text) => {
    expect(formatWater(ml)).toBe(text);
  });
});

describe('water text', () => {
  it('TC-FR05-06 one glass is 250 ml', () => {
    expect(GLASS_ML).toBe(250);
  });

  it('TC-FR05-06 the button reads the action, then today\'s total', () => {
    expect(waterTodayText(750)).toBe('750 ml today');
    expect(waterButtonLabel(750)).toBe('Add a glass of water, 750 ml today');
    expect(waterButtonLabel(0)).toBe('Add a glass of water, 0 ml today');
    // No total yet (loading, or the read failed): just the action.
    expect(waterButtonLabel(null)).toBe('Add a glass of water');
  });

  it('TC-FR05-06 TalkBack hears each change and the new total; the confirm box says how much', () => {
    expect(waterChangeText('added', 250, 750)).toBe('250 ml added. 750 ml today.');
    expect(waterChangeText('removed', 14000, 0)).toBe('14 L removed. 0 ml today.');
    expect(REMOVE_LAST_GLASS).toBe('Remove the last glass of water');
    expect(removeAllWaterMessage(14000)).toBe('All 14 L logged today will be removed.');
  });
});

describe('needsWaterCheck (a run of taps by mistake)', () => {
  // BVA around 4 L and the next whole litre.
  it.each([
    [null, false],
    [3750, false],
    [4000, true],
    [4250, false],
    [4750, false],
    [5000, true],
    [14000, true],
  ])('TC-FR05-10 %s ml -> ask first: %s', (ml, ask) => {
    expect(needsWaterCheck(ml)).toBe(ask);
  });

  it('TC-FR05-10 the question says how much is logged', () => {
    expect(waterCheckMessage(4000)).toBe("You've logged 4 L today. Add another glass?");
  });
});

