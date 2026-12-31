/**
 * @jest-environment node
 */
// Today screen logic (Stage 4): which entries are "today", and the row text.
import { describe, expect, it } from '@jest/globals';

import { localDay } from '@/lib/localDay';
import { NO_SYMPTOMS, SYMPTOM_LABEL, sameForm } from '@/lib/stool';
import { checkInEntryText, dailyGoals, dayRange, entryText, timeLabel, todayGreeting } from '@/lib/today';

describe('dayRange (TC-FR12-01)', () => {
  // A date that answers like a phone at a fixed offset (independent of CI's time zone).
  const at = (iso: string, offsetMin: number) => {
    const d = new Date(iso);
    d.getTimezoneOffset = () => -offsetMin;
    return d;
  };

  it('is the local day: at +60, 23:30 UTC is already tomorrow', () => {
    expect(dayRange(at('2026-06-30T23:30:00.000Z', 60)).day).toBe('2026-07-01');
  });

  it('midnight: 23:59 and 00:00 are different days', () => {
    expect(dayRange(at('2026-12-26T23:59:00.000Z', 0)).day).toBe('2026-12-26');
    expect(dayRange(at('2026-12-27T00:00:00.000Z', 0)).day).toBe('2026-12-27');
  });

  it('the UTC range holds every possible time of that local day (offsets -12h to +14h)', () => {
    const r = dayRange(at('2026-12-26T12:00:00.000Z', 0));
    expect(r).toEqual({ day: '2026-12-26', fromIso: '2026-12-25T10:00:00.000Z', toIso: '2026-12-27T12:00:00.000Z' });
    // The earliest and latest instants that are local 2026-12-26 anywhere:
    const earliest = '2026-12-25T10:00:00.000Z'; // 00:00 at +14h
    const latest = '2026-12-27T11:59:59.999Z'; // 23:59:59.999 at -12h
    expect(localDay(earliest, 840)).toBe('2026-12-26');
    expect(localDay(latest, -720)).toBe('2026-12-26');
    expect(earliest >= r.fromIso && latest < r.toIso).toBe(true);
  });
});

describe('timeLabel', () => {
  it('shows the local 24-hour time of the entry, using ITS offset', () => {
    expect(timeLabel('2026-12-26T09:30:00.000Z', 0)).toBe('09:30');
    expect(timeLabel('2026-06-30T23:30:00.000Z', 60)).toBe('00:30');
    expect(timeLabel('2026-12-26T09:30:00.000Z', null)).toBe('09:30');
  });
});

describe('entryText (TC-FR06-03)', () => {
  it.each([
    [1, 'Type 1: Hard lumps · Constipated'],
    [4, 'Type 4: Smooth and soft · Healthy'],
    [5, 'Type 5: Soft blobs · Soft'],
    [7, 'Type 7: Watery · Diarrhoea'],
  ] as const)('Type %i reads "%s"', (type, title) => {
    expect(entryText({ passed: true, bristolType: type, symptoms: NO_SYMPTOMS })).toEqual({ title, detail: null });
  });

  it('"Tried, nothing passed" has its own title, and lists symptoms in screen order', () => {
    const text = entryText({ passed: false, bristolType: null, symptoms: { ...NO_SYMPTOMS, pain: true, straining: true } });
    expect(text).toEqual({ title: 'Tried, nothing passed', detail: 'Straining, Pain' });
  });

  it('names every symptom with the same words as the Log stool chips', () => {
    const all = { straining: true, pain: true, urgency: true, blood: true, mucus: true, black: true };
    expect(entryText({ passed: true, bristolType: 4, symptoms: all }).detail).toBe(Object.values(SYMPTOM_LABEL).join(', '));
  });
});

describe('todayGreeting', () => {
  it.each([
    [0, "Nothing logged yet today. Log a stool, a meal, heartburn or your mood to get started."],
    [1, "You've logged 1 entry today. Nice work keeping track."],
    [3, "You've logged 3 entries today. Nice work keeping track."],
  ])('%i entries', (n, text) => {
    expect(todayGreeting(n)).toBe(text);
  });

  it('TC-FR05-01 water alone is still a log: Gus doesn\'t say "nothing logged"', () => {
    expect(todayGreeting(0, 250)).toBe('Only water so far today. Log a stool, a meal, heartburn or your mood when you can.');
    expect(todayGreeting(0, 0)).toBe("Nothing logged yet today. Log a stool, a meal, heartburn or your mood to get started.");
    expect(todayGreeting(2, 500)).toBe("You've logged 2 entries today. Nice work keeping track.");
  });
});

describe('sameForm (edit: "changed anything?")', () => {
  const base = { bristolType: 4 as const, symptoms: NO_SYMPTOMS };
  it('is true for the same choices and false for any change', () => {
    expect(sameForm(base, { ...base, symptoms: { ...NO_SYMPTOMS } })).toBe(true);
    expect(sameForm(base, { ...base, bristolType: 5 })).toBe(false);
    expect(sameForm(base, { ...base, symptoms: { ...NO_SYMPTOMS, blood: true } })).toBe(false);
  });
});

describe('checkInEntryText', () => {
  it('TC-FR04-06 lists only the questions that were answered', () => {
    const skipped = { mood: 1, stress: null, sleepHours: null, movement: null } as const;
    expect(checkInEntryText(skipped)).toEqual({ title: 'Mood: Awful', detail: null });
    // 0 hours and "None" are answers, so they show.
    expect(checkInEntryText({ ...skipped, sleepHours: 0, movement: 'none' }).detail).toBe('Slept 0 h · No walk or workout');
  });
});

describe('dailyGoals', () => {
  it('TC-FR13-01 counts each goal from the logs, with the wireframe\'s wording', () => {
    const rows = dailyGoals({ stools: 1, meals: 2, waterMl: 1200, checkIns: 0 });
    expect(rows.map((r) => [r.label, r.shown, r.done])).toEqual([
      ['Log a stool', '1/1', true],
      ['Log 3 meals', '2/3', false],
      ['Drink 2 L water', '1.2 L / 2 L', false],
      ['Mood check-in', '0/1', false],
    ]);
  });

  // BVA at each target: one under, on it, over it.
  it.each([
    ['meals', { meals: 2 }, false],
    ['meals', { meals: 3 }, true],
    ['meals', { meals: 4 }, true],
    ['water', { waterMl: 1999 }, false],
    ['water', { waterMl: 2000 }, true],
    ['stool', { stools: 0 }, false],
    ['mood', { checkIns: 1 }, true],
  ] as const)('TC-FR13-01 %s %j -> done %s', (key, c, done) => {
    const rows = dailyGoals({ stools: 0, meals: 0, waterMl: 0, checkIns: 0, ...c });
    expect(rows.find((r) => r.key === key)!.done).toBe(done);
  });

  it('TC-FR13-01 a count that failed to load shows "–" and is never done', () => {
    const rows = dailyGoals({ stools: null, meals: null, waterMl: null, checkIns: null });
    expect(rows.every((r) => r.shown === '–' && !r.done && r.value === null)).toBe(true);
  });

  it('TC-FR13-01 water at or over the goal still counts (done), in the same short form', () => {
    const water = (ml: number) => dailyGoals({ stools: 0, meals: 0, waterMl: ml, checkIns: 0 })[2].shown;
    expect(water(1750)).toBe('1.75 L / 2 L');
    expect(water(2000)).toBe('2 L / 2 L');
    expect(water(2250)).toBe('2.25 L / 2 L'); // short: never squashes "Drink 2 L water"
    expect(water(14000)).toBe('14 L / 2 L');
  });

  it('TC-FR05-12 the water row uses the user\'s own goal (label, numbers and when it\'s done)', () => {
    const water = (ml: number) => dailyGoals({ stools: 0, meals: 0, waterMl: ml, checkIns: 0, waterGoalMl: 2500 })[2];
    expect(water(2250)).toMatchObject({ label: 'Drink 2.5 L water', shown: '2.25 L / 2.5 L', max: 2500, done: false });
    expect(water(2500)).toMatchObject({ shown: '2.5 L / 2.5 L', done: true });
  });

  it('TC-FR05-12 a goal that couldn\'t be read (null): "Drink water" with "–", never done, never a guessed 2 L', () => {
    const row = dailyGoals({ stools: 0, meals: 0, waterMl: 3000, checkIns: 0, waterGoalMl: null })[2];
    expect(row).toMatchObject({ label: 'Drink water', shown: '–', done: false });
  });

  it('TC-FR13-01 water uses the same units as the tile: ml under a litre (one glass is "250 ml", not "0.25")', () => {
    const water = (ml: number) => dailyGoals({ stools: 0, meals: 0, waterMl: ml, checkIns: 0 })[2].shown;
    expect(water(0)).toBe('0 ml / 2 L');
    expect(water(250)).toBe('250 ml / 2 L');
    expect(water(999)).toBe('999 ml / 2 L');
    expect(water(1000)).toBe('1 L / 2 L');
  });
});

