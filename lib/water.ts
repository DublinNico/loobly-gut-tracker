// =============================================================================
// lib/water.ts: pure logic for + Glass of water (Stage 7, FR-05 #9)
// -----------------------------------------------------------------------------
// One tap on + Glass of water = one glass = one row in water_log (db/db.ts). The day's
// total is the SUM of today's live glasses, so − removes exactly one glass
// and deleted rows never count. No React, no database here.
// =============================================================================

/** One glass, in millilitres (FR-05 Scenario 1). Fixed for now; a custom size could come with Settings. */
export const GLASS_ML = 250;

/**
 * A water amount as people say it. O(1).
 *   0 -> "0 ml", 750 -> "750 ml", 1000 -> "1 L", 1250 -> "1.25 L", 1500 -> "1.5 L"
 * Under a litre stays in ml (a glass is 250 ml); from a litre up it's litres
 * with at most two decimals and no trailing zeros.
 */
export function formatWater(ml: number): string {
  if (ml < 1000) return `${ml} ml`;
  // toFixed(2) then strip zeros: 1.50 -> 1.5, 1.00 -> 1. Number() drops them.
  return `${Number((ml / 1000).toFixed(2))} L`;
}

/** The button's visible detail line, e.g. "750 ml today". */
export function waterTodayText(ml: number): string {
  return `${formatWater(ml)} today`;
}

/**
 * What TalkBack reads for the button: the action first, then today's total,
 * e.g. "Add a glass of water, 750 ml today". Without a total yet (still
 * loading or the read failed), just the action.
 */
export function waterButtonLabel(ml: number | null): string {
  return ml === null ? 'Add a glass of water' : `Add a glass of water, ${waterTodayText(ml)}`;
}

/**
 * What TalkBack says after a change (no toast shows), e.g.
 * "250 ml added. 750 ml today." or "14 L removed. 0 ml today."
 */
export function waterChangeText(kind: 'added' | 'removed', changedMl: number, totalMl: number): string {
  return `${formatWater(changedMl)} ${kind}. ${formatWater(totalMl)} today.`;
}

/** TalkBack names: the − button, and the tile's long press. */
export const REMOVE_LAST_GLASS = 'Remove the last glass of water';
export const REMOVE_ALL_WATER = 'Remove all water today';

/** The "Remove all" confirm box's message, e.g. "All 14 L logged today will be removed." */
export function removeAllWaterMessage(totalMl: number): string {
  return `All ${formatWater(totalMl)} logged today will be removed.`;
}

// ---- The daily water goal (#53) ----------------------------------------------

/** The goal until the user picks their own (user_profile.water_goal_ml is NULL). */
export const DEFAULT_WATER_GOAL_ML = 2000;

/** The goals the picker offers: 1 L to 4 L in 250 ml steps (the database allows only these). */
export const WATER_GOAL_CHOICES: readonly number[] = Array.from({ length: 13 }, (_, i) => 1000 + i * 250);

/** The goal picker's safety line. The app never suggests an amount (CLAUDE.md: never advise). */
export const WATER_GOAL_SAFETY = 'If a doctor has told you how much to drink, follow their advice.';

/** What Gus says in the "goal reached" popup. */
export const WATER_GOAL_REACHED = "Well done! You've hit your water goal!";

/**
 * Did this + reach the goal? True only when the total goes from under the goal
 * to at or over it. Not known before (null) = no: we can't tell it was this tap.
 * O(1).
 */
export function reachedGoal(beforeMl: number | null, afterMl: number, goalMl: number): boolean {
  return beforeMl !== null && beforeMl < goalMl && afterMl >= goalMl;
}

/**
 * From how much + asks "Add another glass?" first: 2 L above the goal, and
 * never below 4 L (a 2 L goal asks from 4 L, a 3 L goal from 5 L).
 */
export function waterCheckFrom(goalMl: number = DEFAULT_WATER_GOAL_ML): number {
  return Math.max(4000, goalMl + 2000);
}

/**
 * From there, + asks first at that amount and every litre after it (e.g. 4 L,
 * 5 L, 6 L…), so a run of taps by mistake gets caught. Not a limit: the user
 * can keep adding.
 */
export function needsWaterCheck(ml: number | null, goalMl: number | null = DEFAULT_WATER_GOAL_ML): boolean {
  if (ml === null || goalMl === null) return false; // goal not known: don't guess where to ask
  const from = waterCheckFrom(goalMl);
  return ml >= from && (ml - from) % 1000 === 0;
}
export function waterCheckMessage(ml: number): string {
  return `You've logged ${formatWater(ml)} today. Add another glass?`;
}

export const WATER_ADD_FAILED = "Couldn't add water. Please try again.";
export const WATER_REMOVE_FAILED = "Couldn't remove water. Please try again.";
