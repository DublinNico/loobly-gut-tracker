// =============================================================================
// lib/todayScroll.ts: ask Today to open at the top next time it's shown
// -----------------------------------------------------------------------------
// Today keeps its scroll position (handy after editing an entry low down).
// The first-launch intro is different: it should always land on the top of
// Today, even when it was played from the dev gallery at the bottom. The
// intro asks for it here; Today takes the request once when it comes into view.
// =============================================================================

let pending = false;

/** The next time Today comes into view, it starts at the top. */
export function scrollTodayToTopNext(): void {
  pending = true;
}

/** Today: true once if a scroll to the top was asked for (then forgotten). */
export function takeScrollTodayToTop(): boolean {
  const asked = pending;
  pending = false;
  return asked;
}
