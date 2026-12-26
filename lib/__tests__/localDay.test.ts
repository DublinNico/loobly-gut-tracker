/**
 * @jest-environment node
 */
// Local-day rules (EN-05): midnight, time zones and clocks-changes.
import { describe, expect, it } from '@jest/globals';

import { stoolInsertParams } from '@/db/queries';
import { addDays, daysBetween, localDay, offsetMinutesAt } from '@/lib/localDay';
import { NO_SYMPTOMS } from '@/lib/stool';

describe('localDay (TC-EN05-01 midnight)', () => {
  it('23:59:59 and 00:00:00 local fall on different days', () => {
    expect(localDay('2026-12-24T23:59:59.999Z', 0)).toBe('2026-12-24');
    expect(localDay('2026-12-25T00:00:00.000Z', 0)).toBe('2026-12-25');
  });

  it('at +60 (Dublin summer), 23:30 UTC is already the next local day', () => {
    expect(localDay('2026-06-30T23:30:00.000Z', 60)).toBe('2026-07-01');
  });

  it('a NULL offset (rows from before v2) is read as UTC', () => {
    expect(localDay('2026-06-30T23:30:00.000Z', null)).toBe('2026-06-30');
  });

  it.each([
    [330, '2026-01-01T18:30:00.000Z', '2026-01-02'], // India: 00:00 next day
    [345, '2026-01-01T18:14:59.000Z', '2026-01-01'], // Nepal: 23:59:59
    [-720, '2026-01-01T11:59:00.000Z', '2025-12-31'], // UTC-12
    [840, '2026-01-01T10:00:00.000Z', '2026-01-02'], // UTC+14
  ])('TC-EN05-02 offset %i: %s is local %s', (offset, utc, day) => {
    expect(localDay(utc, offset)).toBe(day);
  });

  it('refuses a time that is not a time', () => {
    expect(() => localDay('yesterday', 0)).toThrow(/valid time/);
  });
});

describe('TC-EN05-02 a time-zone change', () => {
  it('22:00 in Dublin and 22:00 in New York each fall on their own local day', () => {
    // Dublin winter 22:00 = 22:00 UTC; New York winter 22:00 = 03:00 UTC next day.
    expect(localDay('2026-12-24T22:00:00.000Z', 0)).toBe('2026-12-24');
    expect(localDay('2026-12-26T03:00:00.000Z', -300)).toBe('2026-12-25');
  });
});

describe('offsetMinutesAt (TC-EN05-02 clocks-change)', () => {
  // A date that answers like a phone in Ireland: winter 0, summer -60 from
  // getTimezoneOffset (JavaScript counts the other way round). Faked, so the
  // test doesn't depend on the time zone of the computer running it (CI is UTC).
  const irishDate = (iso: string) => {
    const d = new Date(iso);
    const summer = d.getTime() >= Date.parse('2026-03-29T01:00:00.000Z') && d.getTime() < Date.parse('2026-10-25T01:00:00.000Z');
    d.getTimezoneOffset = () => (summer ? -60 : 0);
    return d;
  };

  it('is 0 in Irish winter and +60 in Irish summer (sign flipped from JavaScript)', () => {
    expect(offsetMinutesAt(irishDate('2026-12-24T12:00:00.000Z'))).toBe(0);
    expect(offsetMinutesAt(irishDate('2026-07-01T12:00:00.000Z'))).toBe(60);
  });

  it('never returns -0', () => {
    expect(Object.is(offsetMinutesAt(irishDate('2026-12-24T12:00:00.000Z')), 0)).toBe(true);
  });

  it('the insert takes the offset AT the entry: a backdated entry from before the March change gets 0', () => {
    // Saved in summer (now), but it happened just before clocks went forward.
    const loggedAt = irishDate('2026-03-29T00:59:00.000Z');
    const now = irishDate('2026-07-01T12:00:00.000Z');
    const params = stoolInsertParams('a', { passed: true, bristolType: 4, loggedAt, symptoms: NO_SYMPTOMS }, now);
    expect(params[params.length - 1]).toBe(0);
    const after = irishDate('2026-03-29T01:00:00.000Z');
    const p2 = stoolInsertParams('b', { passed: true, bristolType: 4, loggedAt: after, symptoms: NO_SYMPTOMS }, now);
    expect(p2[p2.length - 1]).toBe(60);
  });
});

describe('daysBetween and addDays', () => {
  it.each([
    ['2026-12-26', '2026-12-26', 0],
    ['2026-12-25', '2026-12-26', 1],
    ['2026-12-26', '2026-12-25', -1],
    ['2026-03-28', '2026-03-30', 2], // across the clocks-change: still whole days
    ['2026-12-31', '2027-01-01', 1],
  ])('%s to %s is %i', (from, to, n) => {
    expect(daysBetween(from, to)).toBe(n);
  });

  it('refuses a day that is not a day', () => {
    expect(() => daysBetween('soon', '2026-12-26')).toThrow(/valid day/);
  });

  it('steps across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});
