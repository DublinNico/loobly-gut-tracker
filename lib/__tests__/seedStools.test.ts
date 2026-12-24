// Tests for lib/seedStools.ts: the fake development data.
import { describe, expect, it } from '@jest/globals';

import { makeSeedStools } from '@/lib/seedStools';

/**
 * A tiny repeatable "random" generator (mulberry32). The same seed always
 * gives the same numbers, so the tests always see the same fake data.
 */
function seededRandom(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Late evening, so every hour of "today" (07:00-20:59) is in the past.
const END = new Date(2026, 11, 24, 22, 0); // 24 Dec 2026, 22:00 local
const DAY_MS = 24 * 60 * 60 * 1000;

/** A local calendar day as text, e.g. "2026-12-24". */
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

describe('makeSeedStools', () => {
  const entries = makeSeedStools(END, 14, seededRandom(42));

  it('covers exactly 14 days, with 1-3 entries each', () => {
    const perDay = new Map<string, number>();
    for (const e of entries) perDay.set(dayKey(e.loggedAt), (perDay.get(dayKey(e.loggedAt)) ?? 0) + 1);
    expect(perDay.size).toBe(14);
    for (const count of perDay.values()) {
      expect(count).toBeGreaterThanOrEqual(1);
      expect(count).toBeLessThanOrEqual(3);
    }
  });

  it('is never in the future and never older than 14 days', () => {
    for (const e of entries) {
      expect(e.loggedAt.getTime()).toBeLessThanOrEqual(END.getTime());
      expect(e.loggedAt.getTime()).toBeGreaterThan(END.getTime() - 14 * DAY_MS);
    }
  });

  it('is sorted oldest first', () => {
    const times = entries.map((e) => e.loggedAt.getTime());
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it('TC-EN04-10 follows the passed / Bristol rule and never sets red flags', () => {
    for (const e of entries) {
      if (e.passed) {
        expect(e.bristolType).toBeGreaterThanOrEqual(1);
        expect(e.bristolType).toBeLessThanOrEqual(7);
      } else {
        expect(e.bristolType).toBeUndefined();
      }
      expect(e.symptoms.blood).toBe(false);
      expect(e.symptoms.black).toBe(false);
    }
  });

  it('gives the same entries for the same random sequence', () => {
    expect(makeSeedStools(END, 14, seededRandom(42))).toEqual(entries);
  });

  it('skips hours later today that have not happened yet', () => {
    const earlyMorning = new Date(2026, 11, 24, 7, 30);
    for (const e of makeSeedStools(earlyMorning, 3, seededRandom(7))) {
      expect(e.loggedAt.getTime()).toBeLessThanOrEqual(earlyMorning.getTime());
    }
  });

  it('still covers 14 different days across the October clock change (regression)', () => {
    // Found in review: stepping back 24 hours at a time from late evening on
    // the Monday after the clocks go back gave the same date twice (13 days).
    const realTz = process.env.TZ;
    process.env.TZ = 'Europe/Dublin'; // Node applies a new TZ straight away
    try {
      const end = new Date(2026, 9, 26, 23, 30); // Mon 26 Oct 2026, 23:30
      const days = new Set(makeSeedStools(end, 14, () => 0.5).map((e) => dayKey(e.loggedAt)));
      expect(days.size).toBe(14);
    } finally {
      process.env.TZ = realTz;
    }
  });

  it('gives nothing for 0 days', () => {
    expect(makeSeedStools(END, 0, seededRandom(1))).toEqual([]);
  });
});
