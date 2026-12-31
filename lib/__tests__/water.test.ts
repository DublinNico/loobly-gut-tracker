// Unit tests for lib/water.ts: how water amounts read (Stage 7, FR-05).
import { describe, expect, it } from '@jest/globals';

import {
  formatWater,
  GLASS_ML,
  needsWaterCheck,
  reachedGoal,
  WATER_GOAL_CHOICES,
  waterCheckFrom,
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
    expect(waterCheckMessage(4000)).toBe("You've logged 4 L today. Add another glass?");
  });
});

describe('the water goal (#53)', () => {
  it('TC-FR05-12 the picker offers 1 L to 4 L in 250 ml steps', () => {
    expect(WATER_GOAL_CHOICES[0]).toBe(1000);
    expect(WATER_GOAL_CHOICES[WATER_GOAL_CHOICES.length - 1]).toBe(4000);
    expect(WATER_GOAL_CHOICES).toHaveLength(13);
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

