/**
 * @jest-environment node
 */
/// <reference types="node" />
// Tests for lib/backdate.ts (Stage 9b, FR-29): boundary values for times, days
// and "not yet". On days when some country changes its clocks, only the DAY is
// checked, so the tests hold wherever they run.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from '@jest/globals';

import { clockText, dayParam, isFuture, momentOn, timeParam } from '@/lib/backdate';
import { localDay, offsetMinutesAt } from '@/lib/localDay';

describe('momentOn', () => {
  it.each(['2026-12-31', '2027-01-01', '2028-02-29', '2027-07-01'])(
    'TC-FR29-12 %s: 00:00 and 23:59 are both on that local day',
    (day) => {
      for (const time of [{ hour: 0, minute: 0 }, { hour: 23, minute: 59 }]) {
        const moment = momentOn(day, time);
        expect(localDay(moment.toISOString(), offsetMinutesAt(moment))).toBe(day);
        expect([moment.getHours(), moment.getMinutes()]).toEqual([time.hour, time.minute]);
      }
    },
  );

  it.each(['2027-03-28', '2027-10-31'])('TC-FR29-12 %s, a clock-change day: every time stays on that day', (day) => {
    for (const time of [{ hour: 0, minute: 0 }, { hour: 1, minute: 30 }, { hour: 23, minute: 59 }]) {
      const moment = momentOn(day, time);
      expect(localDay(moment.toISOString(), offsetMinutesAt(moment))).toBe(day);
    }
  });

  // In Cairo, 26 April 2024 started at 01:00: midnight was skipped. (A past date,
  // because countries do change their clock rules.) A time zone
  // belongs to the whole process, so this runs the real file in its own one.
  it('TC-FR29-12 a skipped midnight becomes 01:00 on the same day (Cairo)', () => {
    const source = readFileSync(join(__dirname, '../backdate.ts'), 'utf8');
    const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
    const code = `const exports = {}; const require = () => ({}); ${js}
      const m = exports.momentOn('2024-04-26', { hour: 0, minute: 0 });
      console.log([m.getFullYear(), m.getMonth() + 1, m.getDate(), m.getHours(), m.getMinutes()].join(' '));`;
    const out = execFileSync(process.execPath, ['-e', `{ ${code} }`], {
      env: { ...process.env, TZ: 'Africa/Cairo' },
      encoding: 'utf8',
    });
    expect(out.trim()).toBe('2024 4 26 1 0');
  });
});

describe('isFuture', () => {
  const now = new Date(2026, 11, 31, 12, 0, 30);
  it.each([
    [11, 59, false],
    [12, 0, false],
    [12, 1, true],
  ])('TC-FR29-12 at 12:00:30, %s:%s is in the future: %s', (hour, minute, expected) => {
    expect(isFuture(momentOn('2026-12-31', { hour, minute }), now)).toBe(expected);
  });
});

describe('route parameters', () => {
  it.each([
    ['2026-12-31', '2026-12-31'],
    ['2026-12-30', '2026-12-30'],
    ['2027-01-01', null], // tomorrow
    ['2026-02-30', null],
    ['2026-13-01', null],
    ['31-12-2026', null],
    ['', null],
    [null, null],
  ])('TC-FR29-12 day %s is read as %s', (value, expected) => {
    expect(dayParam(value, '2026-12-31')).toBe(expected);
  });

  it.each([
    ['00:00', { hour: 0, minute: 0 }],
    ['23:59', { hour: 23, minute: 59 }],
    ['24:00', null],
    ['12:60', null],
    ['9:05', null],
    [null, null],
  ])('TC-FR29-12 time %s', (value, expected) => {
    expect(timeParam(value)).toEqual(expected);
  });

  it('TC-FR29-12 clockText writes what timeParam reads', () => {
    expect(clockText({ hour: 8, minute: 5 })).toBe('08:05');
  });
});
