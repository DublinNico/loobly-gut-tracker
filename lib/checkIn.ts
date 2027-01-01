// Daily mood check-in: types, words and form rules (Stage 7b, FR-04 #8).
// Pure: no React, no database.
//
// One check-in per local day: checking in again changes today's (db/db.ts
// saveCheckIn, and a unique index in the database).
//
// Only the mood is needed. Everything else can be left out, and "left out"
// is null, never 0 or 'none': Insights must not read a skipped question as an
// answer (CLAUDE.md: unlogged is not "no").

/** 1 = Awful ... 5 = Great. */
export type Mood = 1 | 2 | 3 | 4 | 5;
/** 1 = Chilled ... 5 = Very stressed. */
export type Stress = 1 | 2 | 3 | 4 | 5;
/** 'none' is a real answer ("I didn't"), not the same as null (not answered). */
export type Movement = 'none' | 'walk' | 'workout';

/** In screen order (CheckIn wireframe). */
export const MOODS: readonly Mood[] = [1, 2, 3, 4, 5];
export const STRESS_LEVELS: readonly Stress[] = [1, 2, 3, 4, 5];

export const MOOD_LABEL: Record<Mood, string> = { 1: 'Awful', 2: 'Meh', 3: 'Okay', 4: 'Good', 5: 'Great' };

/** The words at the two ends of the stress scale. */
export const STRESS_LOW = 'Chilled';
export const STRESS_HIGH = 'Very stressed';

/** The key is what's stored, so never rename one; change only the label. */
export const MOVEMENTS: readonly { key: Movement; label: string }[] = [
  { key: 'none', label: 'None' },
  { key: 'walk', label: 'Walk' },
  { key: 'workout', label: 'Workout' },
];

/** What TalkBack reads for a stress button, e.g. "1 of 5, Chilled". O(1). */
export function stressLabel(stress: Stress): string {
  const word = stress === 1 ? STRESS_LOW : stress === 5 ? STRESS_HIGH : null;
  return word ? `${stress} of 5, ${word}` : `${stress} of 5`;
}

// ---- Sleep ---------------------------------------------------------------------

export const SLEEP_MIN = 0;
export const SLEEP_MAX = 24;
export const SLEEP_STEP = 0.5;
/** Where the first tap on − or + starts. Never saved unless the user taps. */
export const SLEEP_START = 7;

/**
 * Hours after one tap on − (-1) or + (1): half an hour less or more, never
 * below 0 or above 24 (FR-04 Scenario 3). Not answered yet: starts at 7. O(1).
 */
export function stepSleep(hours: number | null, direction: 1 | -1): number {
  if (hours === null) return SLEEP_START;
  return Math.min(SLEEP_MAX, Math.max(SLEEP_MIN, hours + direction * SLEEP_STEP));
}

/** "7 h", "7.5 h", or "–" when not answered (never a made-up number). O(1). */
export function sleepText(hours: number | null): string {
  return hours === null ? '–' : `${hours} h`;
}

// ---- The form --------------------------------------------------------------------

/** What the check-in screen holds while you fill it in. null = not answered. */
export type CheckInForm = {
  mood: Mood | null;
  stress: Stress | null;
  sleepHours: number | null;
  movement: Movement | null;
};

export const EMPTY_CHECK_IN: CheckInForm = { mood: null, stress: null, sleepHours: null, movement: null };

/** A check-in ready to save: the mood is always there. */
export type NewCheckIn = Omit<CheckInForm, 'mood'> & { loggedAt: Date; mood: Mood };

/** Form -> check-in, or null while no mood is picked (Done is off then). O(1). */
export function toNewCheckIn(form: CheckInForm, now: Date): NewCheckIn | null {
  if (form.mood === null) return null;
  return { loggedAt: now, mood: form.mood, stress: form.stress, sleepHours: form.sleepHours, movement: form.movement };
}

/** A saved check-in's answers as a form. O(1). */
export function checkInFormOf(c: CheckInForm): CheckInForm {
  return { mood: c.mood, stress: c.stress, sleepHours: c.sleepHours, movement: c.movement };
}

/** True if two forms have the same answers (decides "Discard this log?"). O(1). */
export function sameCheckInForm(a: CheckInForm, b: CheckInForm): boolean {
  return a.mood === b.mood && a.stress === b.stress && a.sleepHours === b.sleepHours && a.movement === b.movement;
}

// ---- Reading values back from the database -------------------------------------------

/** True for a whole number 1-5 (a mood or a stress level). */
export function isOneToFive(n: number | null): n is Mood & Stress {
  return n !== null && Number.isInteger(n) && n >= 1 && n <= 5;
}

export function isMovement(text: string | null): text is Movement {
  return MOVEMENTS.some((m) => m.key === text);
}

// ---- Words -----------------------------------------------------------------------------

/** Gus cheers for Okay or better; he stays calm on an Awful or Meh day. */
export function cheersFor(mood: Mood): boolean {
  return mood >= 3;
}

/** The Saved screen's words: kind, no judgement and no advice. `pastDay` = added later. O(1). */
export function checkInSavedCopy(mood: Mood, pastDay = false): { heading: string; message: string } {
  return {
    heading: 'Check-in saved.',
    message: cheersFor(mood)
      ? 'Thanks for checking in. Gus can compare your days with how your gut is doing.'
      : pastDay
        ? "Sorry that day wasn't a great one. Thanks for checking in anyway."
        : "Sorry today isn't a great one. Thanks for checking in anyway.",
  };
}
