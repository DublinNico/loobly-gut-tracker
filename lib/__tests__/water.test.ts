// Unit tests for lib/water.ts: how water amounts read (Stage 7, FR-05).
import { describe, expect, it } from '@jest/globals';

import { makeT } from '@/lib/i18n/translate';
import {
  formatGlasses,
  GLASS_ML,
  needsWaterCheck,
  reachedGoal,
  WATER_GOAL_CHOICES,
  waterCheckFrom,
  removeAllWaterMessage,
  waterChangeText,
  waterCheckMessage,
  waterAmountLabel,
  waterButtonLabel,
  waterTodayText,
} from '@/lib/water';

const t = makeT('en');

describe('formatGlasses', () => {
  // BVA: none, one (no "s"), two, and the biggest goal.
  it.each([
    [0, '0 glasses'],
    [250, '1 glass'],
    [500, '2 glasses'],
    [1250, '5 glasses'],
    [4000, '16 glasses'],
  ])('TC-FR05-06 %i ml reads "%s"', (ml, text) => {
    expect(formatGlasses(t, ml)).toBe(text);
  });

  it('TC-FR05-06 TalkBack hears glasses of the goal, and never a guessed goal', () => {
    expect(waterAmountLabel(t, 1250, 2000)).toBe("Today's water, 5 of 8 glasses");
    expect(waterAmountLabel(t, 250, null)).toBe("Today's water, 1 glass");
    expect(waterAmountLabel(t, null, 2000)).toBe("Today's water, not loaded");
  });
});

describe('water text', () => {
  it('TC-FR05-06 one glass is 250 ml', () => {
    expect(GLASS_ML).toBe(250);
  });

  it('TC-FR05-06 the button reads the action, then today\'s total', () => {
    expect(waterTodayText(t, 750)).toBe('3 glasses today');
    expect(waterButtonLabel(t, 750)).toBe('Add a glass of water, 3 glasses today');
    expect(waterButtonLabel(t, 0)).toBe('Add a glass of water, 0 glasses today');
    // No total yet (loading, or the read failed): just the action.
    expect(waterButtonLabel(t, null)).toBe('Add a glass of water');
  });

  it('TC-FR05-06 TalkBack hears each change and the new total; the confirm box says how much', () => {
    expect(waterChangeText(t, 'added', 250, 750)).toBe('1 glass added. 3 glasses today.');
    expect(waterChangeText(t, 'removed', 14000, 0)).toBe('56 glasses removed. 0 glasses today.');
    expect(removeAllWaterMessage(t, 14000)).toBe('All 56 glasses logged today will be removed.');
    expect(removeAllWaterMessage(t, 250)).toBe('The glass logged today will be removed.');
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

  it('TC-FR05-14 a goal that couldn\'t be read (null) never asks: no guessing where to start', () => {
    expect(needsWaterCheck(4000, null)).toBe(false);
    expect(needsWaterCheck(6000, null)).toBe(false);
  });

  // With the user's own goal: from goal + 2 L (never below 4 L), then each litre.
  it.each([
    [2000, 4000, true],
    [3000, 4000, false],
    [3000, 5000, true],
    [3000, 6000, true],
    [2250, 4250, true],
    [2250, 5000, false],
    [2250, 5250, true],
    [4000, 5000, false],
    [4000, 6000, true],
    [1000, 4000, true], // a small goal still asks from 4 L
  ])('TC-FR05-14 goal %i: %i ml -> ask first: %s', (goal, ml, ask) => {
    expect(needsWaterCheck(ml, goal)).toBe(ask);
  });

  it('TC-FR05-14 the check starts 2 L above the goal, never below 4 L', () => {
    expect([1000, 2000, 2500, 4000].map((g) => waterCheckFrom(g))).toEqual([4000, 4000, 4500, 6000]);
  });

  it('TC-FR05-10 the question says how much is logged', () => {
    expect(waterCheckMessage(t, 4000)).toBe("You've logged 16 glasses today. Add another glass?");
  });
});

describe('the water goal (#53)', () => {
  it('TC-FR05-12 the picker offers 1 L to 4 L in steps of one glass', () => {
    expect(WATER_GOAL_CHOICES[0]).toBe(1000);
    expect(WATER_GOAL_CHOICES[WATER_GOAL_CHOICES.length - 1]).toBe(4000);
    expect(WATER_GOAL_CHOICES).toHaveLength(13);
    expect(WATER_GOAL_CHOICES.every((ml) => ml % GLASS_ML === 0)).toBe(true); // always whole glasses
    expect(WATER_GOAL_CHOICES.every((ml, i) => i === 0 || ml - WATER_GOAL_CHOICES[i - 1] === 250)).toBe(true);
  });

  // BVA around the goal.
  it.each([
    [1750, 2000, 2000, true], // reaches it exactly
    [1900, 2150, 2000, true], // passes it
    [2000, 2250, 2000, false], // already there
    [1500, 1750, 2000, false], // not yet
    [null, 2000, 2000, false], // total wasn't known: can't tell it was this tap
    [2250, 2500, 2500, true], // the user's own 2.5 L goal
    [2500, 2750, 2500, false], // already reached earlier
  ] as const)('TC-FR05-13 %s -> %s ml with a %i goal: reached = %s', (before, after, goal, reached) => {
    expect(reachedGoal(before, after, goal)).toBe(reached);
  });
});

