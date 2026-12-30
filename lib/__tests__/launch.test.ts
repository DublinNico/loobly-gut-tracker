// The first-launch check behind app/_layout.tsx (FR-26).
import { describe, expect, it } from '@jest/globals';

import { shouldShowIntro } from '@/lib/launch';

describe('shouldShowIntro', () => {
  it('TC-FR26-05 not seen yet: show the intro; seen: straight to the app', async () => {
    expect(await shouldShowIntro(async () => false)).toBe(true);
    expect(await shouldShowIntro(async () => true)).toBe(false);
  });

  it('TC-FR26-05 the check fails: straight to the app (never block it for an intro)', async () => {
    expect(
      await shouldShowIntro(async () => {
        throw new Error('database is locked');
      }),
    ).toBe(false);
  });
});
