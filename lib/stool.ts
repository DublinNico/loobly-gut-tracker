// Stool log types: the shape of a stool entry in app code.
import { zoneOf } from '@/lib/bristol';
import type { T } from '@/lib/i18n/translate';

// Kept in lib/ (pure, no database) so screens, db/ and pure logic can all share them.

/** Bristol stool scale: 1-2 constipated, 3-4 healthy, 5 soft, 6-7 diarrhoea. */
export type BristolType = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** The symptom checkboxes on Log stool. All optional ticks, default false. */
export type StoolSymptoms = {
  straining: boolean;
  pain: boolean;
  urgency: boolean;
  /** Red flag: shows the "see your GP" card (Stage 3). */
  blood: boolean;
  mucus: boolean;
  /** Red flag: black, tarry stool. */
  black: boolean;
};

/** Every symptom unticked: a handy starting value. */
export const NO_SYMPTOMS: StoolSymptoms = {
  straining: false,
  pain: false,
  urgency: false,
  blood: false,
  mucus: false,
  black: false,
};

/** The fields every new stool entry has, whichever kind it is. */
type NewStoolBase = {
  /** When it happened (usually "now"). Stored as UTC text. */
  loggedAt: Date;
  symptoms: StoolSymptoms;
  note?: string;
};

/**
 * A new stool entry, before it's saved.
 *
 * This is a "discriminated union": `passed` decides which shape is allowed.
 * - passed: true  -> a bowel movement, MUST have a Bristol type
 * - passed: false -> "Tried, nothing passed", must NOT have one
 * TypeScript refuses `{ passed: false, bristolType: 4 }` before the app even
 * runs, and the database's CHECK rule refuses it again as a safety net.
 */
export type NewStool =
  | (NewStoolBase & { passed: true; bristolType: BristolType })
  | (NewStoolBase & { passed: false; bristolType?: never });

// ---------------------------------------------------------------------------
// Log stool form rules (Stage 3). Pure functions, unit-tested.
// ---------------------------------------------------------------------------

/** What the Log stool screen holds while you fill it in. */
export type StoolForm = {
  /** null = no type picked yet, so Save stays disabled. */
  bristolType: BristolType | null;
  symptoms: StoolSymptoms;
};

/** An empty form: nothing picked, nothing ticked. */
export const EMPTY_STOOL_FORM: StoolForm = { bristolType: null, symptoms: NO_SYMPTOMS };

/** The symptoms, in the order they're shown (Log stool chips and the Today timeline). */
export const SYMPTOMS = ['urgency', 'straining', 'pain', 'mucus', 'blood', 'black'] as const satisfies readonly (keyof StoolSymptoms)[];

/** True if two forms have the same type and the same symptoms (edit mode: "changed anything?"). */
export function sameForm(a: StoolForm, b: StoolForm): boolean {
  if (a.bristolType !== b.bristolType) return false;
  return (Object.keys(a.symptoms) as (keyof StoolSymptoms)[]).every((k) => a.symptoms[k] === b.symptoms[k]);
}

/**
 * True if leaving now would lose something: a type is picked or any symptom
 * is ticked. The Log stool screen asks "Discard this log?" only when this is
 * true; an untouched form closes straight away.
 * A form pre-filled by Undo counts too: that entry was already undone, so
 * leaving would lose it.
 * O(1): there are always 6 symptoms.
 */
export function hasUnsavedChoices(form: StoolForm): boolean {
  // Object.values turns { straining: false, pain: true, … } into [false, true, …];
  // .some(Boolean) is true if at least one of them is true.
  return form.bristolType !== null || Object.values(form.symptoms).some(Boolean);
}

/** Everything the Log stool screen knows when the user tries to leave it. */
export type LeaveState = {
  /** hasUnsavedChoices(form): a type picked or a symptom ticked. */
  unsavedChoices: boolean;
  /** An Undo pre-fill has landed (it may look empty, but it IS an entry). */
  prefilled: boolean;
  /** A save is running right now. */
  saving: boolean;
  /** The save finished; we're on our way to the Saved screen. */
  saved: boolean;
  /** The user picked Discard in the dialog. */
  discarding: boolean;
};

/**
 * What happens when the user taps X or Back on Log stool:
 * - 'leave': close straight away (untouched form, saved, or Discard chosen).
 * - 'wait':  a save is running, so ignore it. Closing now would hide the
 *            result: if the save failed, its error and retry would be on a
 *            closed screen and the choices lost (PR #42 review).
 * - 'ask':   show "Discard this log?".
 * Checked in this order, so a finished save or Discard always wins.
 */
export function leaveDecision(s: LeaveState): 'leave' | 'wait' | 'ask' {
  if (s.saved || s.discarding) return 'leave';
  if (s.saving) return 'wait';
  if (s.unsavedChoices || s.prefilled) return 'ask';
  return 'leave';
}

/** True if the entry needs the gentle "see your GP" card: blood or black stool. */
export function hasRedFlag(symptoms: StoolSymptoms): boolean {
  return symptoms.blood || symptoms.black;
}

/**
 * Turns the form into an entry ready to save.
 * - passed = true (Save): needs a Bristol type, else it throws. The screen
 *   disables Save without one, and the database refuses it too.
 * - passed = false ("Tried, nothing passed"): any picked type is dropped,
 *   because "nothing passed" never has a Bristol type. Symptoms are kept.
 */
export function toNewStool(form: StoolForm, passed: boolean, now: Date): NewStool {
  const base = { loggedAt: now, symptoms: { ...form.symptoms } };
  if (!passed) return { ...base, passed: false };
  // Safety net: users never see this, because Save is disabled until a type is
  // picked. Keep it: it also tells TypeScript that bristolType isn't null below,
  // and it stops a stool with no type if that button is ever broken.
  if (form.bristolType === null) {
    throw new Error('Pick a Bristol type before saving.');
  }
  return { ...base, passed: true, bristolType: form.bristolType };
}

/** One sentence about where a type sits on the scale: on Log stool once it's picked, and on Saved. O(1). */
export function rangeSentence(t: T, type: BristolType): string {
  return t(`range.${zoneOf(type)}`, { type });
}

/** The words on the Saved screen. */
export type SavedCopy = { heading: string; message: string };

/**
 * What Gus says after a save. Full, friendly sentences; facts about the scale
 * only, never a diagnosis. After a red flag the heading is calm, not cheering.
 */
export function savedCopy(t: T, entry: { passed: boolean; bristolType?: BristolType | null }, redFlag: boolean): SavedCopy {
  const heading = redFlag ? t('saved.logged') : t('saved.niceOne');
  const type = entry.bristolType;
  // "Nothing passed" has no type: null from the database, or not set at all.
  if (!entry.passed || type === null || type === undefined) {
    return { heading, message: t('saved.nothingPassed') };
  }
  // One rule for zones, from lib/bristol.ts (review fix A), never repeated here.
  return { heading, message: rangeSentence(t, type) };
}
