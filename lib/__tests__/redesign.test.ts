// Tests for the redesign's pure logic: appearance, what fits, and Today's words.
import { describe, expect, it } from '@jest/globals';

import { parseChoice, resolveMode } from '@/lib/appearance';
import { makeT } from '@/lib/i18n/translate';
import { circleWords, DAY_RING_GAP, dayCircle, dayNumberStep, largeTextStep, logRow, pictureSize, scrollToCard, tabNamesFit, tileRow, weekCircle, wordStep } from '@/lib/layout';
import { dailyGoals } from '@/lib/today';
import { circleLabel, heartburnCircle, mealsCircle, moodCircle, waterCircle } from '@/lib/todayCircles';
import { todaySentence } from '@/lib/todaySentence';
import { edge, palettes, screenEdge, touchTarget, typeScale, type TypeVariant } from '@/theme';

const t = makeT('en');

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

describe('what fits', () => {
  it('TC-EN03-06 the tab names show while "Medicines" fits', () => {
    expect(tabNamesFit(86, 1)).toBe(true); // a 360 dp phone
    expect(tabNamesFit(86, 1.5)).toBe(false);
  });

  it('TC-EN02-11 seven stool tiles are never narrower than a finger, and a row that does not fit says so', () => {
    expect(tileRow(7, 412 - 40, undefined)).toEqual({ width: 48, gap: 6, fits: true });
    expect(tileRow(7, 360 - 40, undefined)).toEqual({ width: 44, gap: 2, fits: true });
    expect(tileRow(7, 359 - 40, undefined)).toEqual({ width: 44, gap: 6, fits: false });
    // "Breakfast" under its tile needs more room with a large font.
    expect(tileRow(4, 372, 72).fits).toBe(true);
    expect(tileRow(4, 320, 72 * 1.3)).toEqual({ width: 72 * 1.3, gap: 6, fits: false });
  });

  it('TC-EN02-11 a drawing gives way on a short phone, down to its smallest size', () => {
    const size = (windowHeight: number) => pictureSize({ windowHeight, rest: 600, max: 200, min: 100 });
    expect([size(900), size(800), size(750), size(700), size(500)]).toEqual([200, 200, 150, 100, 100]);
  });

  // BVA: 44 is the narrowest share a day ever gets (a finger), 52 a 412 dp phone's.
  it.each([44, 44.6, 48, 52, 60])('TC-EN02-11 with %s dp a day, the ring of a chosen day never touches the next circle', (share) => {
    const circle = dayCircle(share);
    const ring = circle + 2 * (DAY_RING_GAP + edge.picked);
    expect(ring).toBeLessThanOrEqual(share);
    expect(share - ring / 2 - circle / 2).toBeGreaterThanOrEqual(4); // clear space between them
    expect(circle).toBeGreaterThanOrEqual(36);
  });

  it("TC-EN02-11 a day's two digits always fit its circle, at full size when there is room", () => {
    for (const width of [320, 360, 412]) {
      const circle = dayCircle(Math.max(touchTarget, (width - 2 * screenEdge) / 7));
      for (const scale of [0.85, 1, 1.5, 2]) expect(typeScale[dayNumberStep(circle, scale)].fontSize * scale * 1.2).toBeLessThanOrEqual(circle);
    }
    expect(dayNumberStep(40, 1)).toBe('body');
    expect(dayNumberStep(36, 2)).toBe('small');
    expect(dayNumberStep(36, 3)).toBe('label');
  });

  it('TC-EN02-11 a name in the log never breaks: the time moves under it, then the size steps down', () => {
    // "Míchompordach" (Irish for "Uncomfortable") is 7.55 font sizes wide in real Nunito 800, a time 2.65 in Nunito 700.
    for (const width of [320, 360, 412]) {
      // Every step of 0.01: a size that's only just too wide shows up between the usual settings.
      for (let scale = 0.85; scale <= 1.8; scale += 0.01) {
        const { timeUnder, variant } = logRow(width, scale);
        const time = timeUnder ? 0 : 12 + typeScale.small.fontSize * scale * 2.65;
        expect(typeScale[variant].fontSize * scale * 7.55 + time).toBeLessThanOrEqual(width - 2 * screenEdge - 50 - 16 - 2 * 12);
      }
    }
    expect(logRow(412, 1)).toEqual({ timeUnder: false, variant: 'body' });
    expect(logRow(412, 2)).toEqual({ timeUnder: true, variant: 'body' });
    expect(logRow(360, 2)).toEqual({ timeUnder: true, variant: 'small' });
  });

  it("TC-EN02-11 Saved's seven week circles never touch", () => {
    for (const width of [320, 342, 360, 412]) expect(7 * (weekCircle(width) + 2)).toBeLessThanOrEqual(width - 2 * screenEdge);
    expect(weekCircle(412)).toBe(42);
  });

  // The section starts at 400 and the card is 130 high unless it says so.
  it('TC-EN02-11 a warning card is seen whole, or from its top when it is taller than the view', () => {
    expect(scrollToCard(400, 300, 130, 600)).toBe(400); // room to spare: the heading stays at the top
    expect(scrollToCard(400, 302, 166, 360)).toBe(400 + 302 + 166 + 8 - 360); // just the card's end at the bottom
    expect(scrollToCard(400, 632, 474, 568)).toBe(400 + 632 + 474 + 8 - 568);
    expect(scrollToCard(400, 600, 700, 568)).toBe(1000); // too tall: its title first
  });

  it('TC-EN02-11 a month name fits on one line on small phones and with large text', () => {
    // The widest in real Nunito 900, in font sizes: September 5.32, November 4.97, December 4.89.
    for (const width of [320, 360, 384, 412]) {
      for (const scale of [0.85, 1, 1.1, 1.15, 1.3, 1.5]) {
        const room = width - 2 * screenEdge - 2 * touchTarget;
        const step = largeTextStep(wordStep('screen', 'September', room, scale), scale);
        expect(typeScale[step].fontSize * scale * 5.32).toBeLessThanOrEqual(room);
      }
    }
    expect(wordStep('screen', 'September', 412 - 2 * screenEdge - 2 * touchTarget, 1)).toBe('screen'); // full size on the reference phone
  });

  it('TC-EN02-11 with a very large font the biggest sizes step down, but never below their normal size', () => {
    for (const variant of Object.keys(typeScale) as TypeVariant[]) {
      expect(largeTextStep(variant, 1)).toBe(variant);
      for (const scale of [1, 1.15, 1.3, 1.5, 2]) {
        const shown = typeScale[largeTextStep(variant, scale)].fontSize * scale;
        expect(shown).toBeGreaterThanOrEqual(typeScale[variant].fontSize);
      }
    }
    expect(largeTextStep('picked', 2)).toBe('heading'); // "Uncomfortable" at 40, not 76
    expect(largeTextStep('body', 2)).toBe('body'); // small text grows in full
  });
});

describe("Today's round buttons", () => {
  it('TC-FR13-12 meals: how many of the goal, and how full the ring is', () => {
    expect(mealsCircle(t, 0)).toEqual({ value: '0 of 3', part: 0 });
    expect(mealsCircle(t, 2).part).toBeCloseTo(2 / 3);
    expect(mealsCircle(t, 4)).toEqual({ value: '4 of 3', part: 1 }); // over the goal: full, never more
    expect(mealsCircle(t, null)).toEqual({ value: 'Not loaded', part: 0 });
  });

  it.each([
    [0, 2000, '0 of 8', 0],
    [750, 2000, '3 of 8', 0.375],
    [1250, 2500, '5 of 10', 0.5],
    [2250, 2000, '9 of 8', 1],
  ])('TC-FR13-12 %i ml of a %i ml goal shows "%s"', (ml, goal, value, part) => {
    expect(waterCircle(t, ml, goal)).toEqual({ value, part });
  });

  it('TC-FR05-12 a goal that could not be read: just the amount, and an empty ring, never a guessed goal', () => {
    expect(waterCircle(t, 3000, null)).toEqual({ value: '12 glasses', part: 0 });
    expect(waterCircle(t, null, 2000)).toEqual({ value: 'Not loaded', part: 0 });
  });

  // The widest words in real Nunito: "Not logged" 5.22 font sizes (700), "Heartburn" 5.03 (900).
  it.each([320, 360, 384, 412])('TC-FR13-12 on a %s dp phone no word under a circle breaks, at any font size', (width) => {
    for (const scale of [0.85, 1, 1.1, 1.15, 1.3, 1.5, 2]) {
      const { perLine, variant } = circleWords(width, scale);
      expect(typeScale[variant].fontSize * scale * 5.23).toBeLessThanOrEqual((width - 2 * (screenEdge - 8)) / perLine);
    }
    expect(circleWords(width, 1).perLine).toBe(4);
  });

  it('TC-FR13-12 heartburn: unlogged is not "None"; only a "No heartburn" log is', () => {
    expect(heartburnCircle(t, []).value).toBe('Not logged');
    expect(heartburnCircle(t, [0]).value).toBe('None today');
    expect(heartburnCircle(t, [3]).value).toBe('1 time');
    expect(heartburnCircle(t, [3, 0, 5])).toEqual({ value: '2 times', part: 0 }); // no goal, so no ring
    expect(heartburnCircle(t, null).value).toBe('Not loaded');
  });

  it('TC-FR13-12 mood', () => {
    expect(moodCircle(t, 4)).toEqual({ value: 'Good', part: 1 });
    expect(moodCircle(t, null)).toEqual({ value: 'Not logged', part: 0 });
    expect(moodCircle(t, undefined)).toEqual({ value: 'Not loaded', part: 0 });
  });

  it('TC-FR13-12 TalkBack hears the action, then the value', () => {
    expect(circleLabel(t, 'Log a meal', mealsCircle(t, 2))).toBe('Log a meal, 2 of 3');
    expect(circleLabel(t, 'Log heartburn', heartburnCircle(t, []))).toBe('Log heartburn, not logged');
  });
});

describe("Gus's sentence on Today", () => {
  const goals = (c: Partial<Parameters<typeof dailyGoals>[0]> = {}) => dailyGoals({ stools: 0, meals: 0, waterMl: 0, checkIns: 0, ...c });

  it('TC-FR13-13 names what is left of the four goals', () => {
    expect(todaySentence(t, goals({ stools: 1, meals: 1 }), true)).toBe('You have two meals, some water and a mood check-in left today.');
    expect(todaySentence(t, goals({ meals: 2, waterMl: 2000, checkIns: 1 }), true)).toBe('You have a stool and one meal left today.');
    expect(todaySentence(t, goals({ stools: 1, meals: 3, waterMl: 1999, checkIns: 1 }), true)).toBe('You have some water left today.');
  });

  it('TC-FR13-13 nothing logged, all still open, all done', () => {
    expect(todaySentence(t, goals(), false)).toBe('Nothing is logged yet today. What comes first?');
    expect(todaySentence(t, goals({ waterMl: 250 }), true)).toBe("You've made a start. All four goals are still open.");
    expect(todaySentence(t, goals({ stools: 2, meals: 5, waterMl: 2000, checkIns: 1 }), true)).toBe("You've done all four goals today. Nice work!");
  });

  it('TC-FR13-13 never guesses when something could not be read', () => {
    const failed = "Some of today's log couldn't be loaded.";
    expect(todaySentence(t, null, false)).toBe(failed);
    expect(todaySentence(t, goals({ meals: null }), true)).toBe(failed);
    expect(todaySentence(t, goals({ waterGoalMl: null, waterMl: 250 }), true)).toBe(failed);
    expect(todaySentence(t, goals(), false, false)).toBe(failed); // heartburn couldn't be read
  });
});
