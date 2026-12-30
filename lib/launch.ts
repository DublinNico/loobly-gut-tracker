// =============================================================================
// lib/launch.ts: should this launch show the first-launch intro? (FR-26)
// -----------------------------------------------------------------------------
// Pure logic, so it can be tested without the whole app shell. The root
// layout (app/_layout.tsx) asks this before hiding the splash.
// =============================================================================

/**
 * true only if the intro has never been seen. If the check fails (e.g. the
 * database can't be read), false: never block the app for an intro.
 */
export async function shouldShowIntro(introSeen: () => Promise<boolean>): Promise<boolean> {
  try {
    return !(await introSeen());
  } catch {
    return false;
  }
}
