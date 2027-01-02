/**
 * @jest-environment node
 */
import { describe, expect, it } from '@jest/globals';

import { makeT } from '@/lib/i18n/translate';
import type { StoolFact } from '@/lib/insights/facts';
import { daysSinceLastLoggedPoo, lastPooCopy } from '@/lib/insights/lastPoo';

const t = makeT('en');

const stool = (at: string, passed: boolean, extra: Partial<StoolFact> = {}): StoolFact => ({
  id: at,
  at,
  offsetMin: 0,
  deletedAt: null,
  passed,
  bristolType: passed ? 4 : null,
  ...extra,
});
const TODAY = '2026-12-26';

describe('daysSinceLastLoggedPoo (TC-EN05-07)', () => {
  it('no stools at all gives null', () => {
    expect(daysSinceLastLoggedPoo([], TODAY)).toBeNull();
  });

  it('a poo today is 0, and one at 23:50 yesterday is 1 (midnight)', () => {
    expect(daysSinceLastLoggedPoo([stool('2026-12-26T00:00:00.000Z', true)], TODAY)).toBe(0);
    expect(daysSinceLastLoggedPoo([stool('2026-12-25T23:50:00.000Z', true)], TODAY)).toBe(1);
  });

  it('uses the latest poo, whatever order they come in', () => {
    const stools = [stool('2026-12-22T09:00:00.000Z', true), stool('2026-12-24T09:00:00.000Z', true), stool('2026-12-20T09:00:00.000Z', true)];
    expect(daysSinceLastLoggedPoo(stools, TODAY)).toBe(2);
  });

  it('"Tried, nothing passed" is not a poo', () => {
    const stools = [stool('2026-12-20T09:00:00.000Z', true), stool('2026-12-25T09:00:00.000Z', false)];
    expect(daysSinceLastLoggedPoo(stools, TODAY)).toBe(6);
    expect(daysSinceLastLoggedPoo([stool('2026-12-25T09:00:00.000Z', false)], TODAY)).toBeNull();
  });

  it('TC-EN05-05 an undone poo is ignored', () => {
    const stools = [
      stool('2026-12-20T09:00:00.000Z', true),
      stool('2026-12-25T09:00:00.000Z', true, { deletedAt: '2026-12-25T09:01:00.000Z' }),
    ];
    expect(daysSinceLastLoggedPoo(stools, TODAY)).toBe(6);
  });

  it('TC-EN05-02 uses the local day: 23:30 UTC at +60 is the next day', () => {
    expect(daysSinceLastLoggedPoo([stool('2026-12-25T23:30:00.000Z', true, { offsetMin: 60 })], TODAY)).toBe(0);
  });

  it('never goes negative (an entry "ahead" after flying west counts as today)', () => {
    expect(daysSinceLastLoggedPoo([stool('2026-12-27T01:00:00.000Z', true)], TODAY)).toBe(0);
  });
});

describe('lastPooCopy', () => {
  it.each([
    [null, 'No poos logged yet.'],
    [0, 'You logged a poo today.'],
    [1, '1 day since your last logged poo.'],
    [4, '4 days since your last logged poo.'],
  ])('%p -> %s', (days, text) => {
    expect(lastPooCopy(t, days)).toBe(text);
  });
});
