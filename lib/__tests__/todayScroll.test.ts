// lib/todayScroll.ts: the intro asks Today to open at the top, once.
import { describe, expect, it } from '@jest/globals';

import { scrollTodayToTopNext, takeScrollTodayToTop } from '@/lib/todayScroll';

describe('todayScroll', () => {
  it('TC-FR26-03 a request is taken once; nothing asked, nothing taken', () => {
    expect(takeScrollTodayToTop()).toBe(false);
    scrollTodayToTopNext();
    expect(takeScrollTodayToTop()).toBe(true);
    expect(takeScrollTodayToTop()).toBe(false); // later visits keep their place
  });
});
