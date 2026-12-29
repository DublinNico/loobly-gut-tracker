/**
 * @jest-environment node
 */
// Today screen logic (Stage 4): which entries are "today", and the row text.
import { describe, expect, it } from '@jest/globals';

import { localDay } from '@/lib/localDay';
import { NO_SYMPTOMS, SYMPTOM_LABEL, sameForm } from '@/lib/stool';
import { dayRange, entryText, timeLabel, todayGreeting } from '@/lib/today';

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
    [0, "Nothing logged yet today. Log a stool, a meal or heartburn to get started."],
    [1, "You've logged 1 entry today. Nice work keeping track."],
    [3, "You've logged 3 entries today. Nice work keeping track."],
  ])('%i entries', (n, text) => {
    expect(todayGreeting(n)).toBe(text);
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
