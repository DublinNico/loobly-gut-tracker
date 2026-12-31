// XP for logging (Stage 8, FR-13 #17).
import { describe, expect, it } from '@jest/globals';

import { totalXp, type LogCounts } from '@/lib/xp';

const none: LogCounts = { stools: 0, meals: 0, heartburn: 0, checkIns: 0, waterDays: 0 };

describe('totalXp', () => {
  it('TC-FR13-03 no logs: 0', () => expect(totalXp(none)).toBe(0));

  it.each(Object.keys(none) as (keyof LogCounts)[])('TC-FR13-03 one of %s: 10', (kind) => {
    expect(totalXp({ ...none, [kind]: 1 })).toBe(10);
  });

  it('TC-FR13-03 adds every kind up', () => {
    expect(totalXp({ stools: 1, meals: 2, heartburn: 3, checkIns: 4, waterDays: 5 })).toBe(150);
  });
});
