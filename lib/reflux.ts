// Heartburn / reflux log types and form rules (Stage 6, FR-03 #7).
// Pure: no React, no database.
//
// Severity: 1-5 is an episode (Mild ... Severe). 0 is "No heartburn": it logs
// the day as checked (so symptom-free days count in Insights) but is never
// counted as an episode (CLAUDE.md).

/** 0 = "No heartburn", 1-5 = an episode. */
export type Severity = 0 | 1 | 2 | 3 | 4 | 5;

/** The severities you can pick on the screen (0 has its own button). */
export type EpisodeSeverity = Exclude<Severity, 0>;

export const EPISODE_SEVERITIES: readonly EpisodeSeverity[] = [1, 2, 3, 4, 5];

/** The words for each severity (CLAUDE.md). */
export const SEVERITY_LABEL: Record<EpisodeSeverity, string> = {
  1: 'Mild',
  2: 'Annoying',
  3: 'Uncomfortable',
  4: 'Bad',
  5: 'Severe',
};

/**
 * The tags, in screen order, in three groups (LogReflux wireframe):
 * - 'feel':  what you felt (symptoms)
 * - 'start': when it started
 * - 'help':  what helped
 * Food triggers (spicy, alcohol, lying down within 3h of eating...) are NOT
 * here: they're on Log meal, and Insights links heartburn to the meals in the
 * 3 hours before (Stage 6 decision), so nothing is asked twice.
 * The key is what's stored in reflux_tag.tag, so never rename a key once
 * released; change only the label. New tags need no migration.
 */
export const REFLUX_TAGS = [
  { key: 'burning_chest', label: 'Burning chest', group: 'feel' },
  { key: 'chest_pain', label: 'Chest pain', group: 'feel' },
  { key: 'sour_taste', label: 'Sour taste', group: 'feel' },
  { key: 'food_coming_up', label: 'Food coming up', group: 'feel' },
  { key: 'burping', label: 'Burping', group: 'feel' },
  { key: 'bloating', label: 'Bloating', group: 'feel' },
  { key: 'sore_throat_cough', label: 'Sore throat or cough', group: 'feel' },
  { key: 'nausea', label: 'Nausea', group: 'feel' },
  { key: 'trouble_swallowing', label: 'Trouble swallowing', group: 'feel' },
  { key: 'vomiting', label: 'Vomiting', group: 'feel' },
  { key: 'after_eating', label: 'After eating', group: 'start' },
  { key: 'lying_down', label: 'Lying down', group: 'start' },
  { key: 'bending_over', label: 'Bending over', group: 'start' },
  { key: 'woke_me_up', label: 'Woke me up', group: 'start' },
  { key: 'stressed', label: 'Stressed', group: 'start' },
  { key: 'antacid', label: 'Antacid', group: 'help' },
  { key: 'prescribed_medicine', label: 'Prescribed medicine', group: 'help' },
  { key: 'water_milk', label: 'Water or milk', group: 'help' },
  // "Nothing helped", not "Nothing": Today lists tags without their
  // headings, where "Nothing" would read as "felt nothing" (stage review).
  { key: 'nothing_helped', label: 'Nothing helped', group: 'help' },
] as const;

/** One tag key. */
export type RefluxTag = (typeof REFLUX_TAGS)[number]['key'];

/** Which heading a tag sits under. */
export type RefluxTagGroup = (typeof REFLUX_TAGS)[number]['group'];

/** The tags of one group, in screen order. */
export const refluxTagsInGroup = (group: RefluxTagGroup) => REFLUX_TAGS.filter((t) => t.group === group);

const TAG_KEYS: ReadonlySet<string> = new Set(REFLUX_TAGS.map((t) => t.key));
const TAG_LABEL = new Map<string, string>(REFLUX_TAGS.map((t) => [t.key, t.label]));
const TAG_GROUP = new Map<string, RefluxTagGroup>(REFLUX_TAGS.map((t) => [t.key, t.group]));

/** True if `tag` is one of ours (guards text read back from the database). O(1). */
export function isRefluxTag(tag: string): tag is RefluxTag {
  return TAG_KEYS.has(tag);
}

/** The user-facing name of a tag. O(1). */
export function refluxTagLabel(tag: RefluxTag): string {
  return TAG_LABEL.get(tag) ?? tag;
}

/** Tags in screen order (sets have no order of their own). O(19). */
export function sortRefluxTags(tags: Iterable<RefluxTag>): RefluxTag[] {
  const have = new Set(tags);
  return REFLUX_TAGS.map((t) => t.key).filter((k) => have.has(k));
}

/** True if a number read back from the database is a valid severity. */
export function isSeverity(n: number): n is Severity {
  return Number.isInteger(n) && n >= 0 && n <= 5;
}

/**
 * Red flags (FR-03 Scenarios 3 and 4, CLAUDE.md): trouble swallowing, or
 * vomiting with reflux, show a gentle "contact your GP soon" card; chest pain
 * shows when to call 112 or 999. Only once ticked. Never a diagnosis. O(k).
 */
const REFLUX_RED_FLAGS: ReadonlySet<RefluxTag> = new Set<RefluxTag>(['chest_pain', 'trouble_swallowing', 'vomiting']);

/** The GP card's words for a heartburn red flag. */
export const REFLUX_GP_TITLE = 'Contact your GP soon';
export const REFLUX_GP_MESSAGE =
  "Trouble swallowing or vomiting with heartburn is worth getting checked. Please contact your GP soon, especially if it keeps happening.";

/** The chest-pain card: shown only when "Chest pain" is ticked (2027-01-01). */
export const CHEST_PAIN_TITLE = 'When to call 112 or 999';
export const CHEST_PAIN_MESSAGE =
  "Chest pain with breathlessness, sweating, or pain spreading to your arm or jaw isn't heartburn. Call 112 or 999.";

export type RefluxNote = { title: string; message: string };
const CHEST_PAIN_NOTE: RefluxNote = { title: CHEST_PAIN_TITLE, message: CHEST_PAIN_MESSAGE };
const GP_NOTE: RefluxNote = { title: REFLUX_GP_TITLE, message: REFLUX_GP_MESSAGE };

/** The cards these tags need: chest pain first (it can't wait), then the GP one. O(k). */
export function refluxNotes(tags: Iterable<RefluxTag>): RefluxNote[] {
  const flags = [...tags].filter((t) => REFLUX_RED_FLAGS.has(t));
  const notes: RefluxNote[] = [];
  if (flags.includes('chest_pain')) notes.push(CHEST_PAIN_NOTE);
  if (flags.some((t) => t !== 'chest_pain')) notes.push(GP_NOTE);
  return notes;
}

/**
 * What Log heartburn tells Saved (the `redFlag` param), so the right cards show
 * even if the entry can't be read back. undefined = no red flag.
 */
export type RefluxFlag = '1' | 'chest' | 'both';
export function refluxFlag(tags: Iterable<RefluxTag>): RefluxFlag | undefined {
  const notes = refluxNotes(tags);
  if (notes.length === 0) return undefined;
  if (notes.length === 2) return 'both';
  return notes[0] === CHEST_PAIN_NOTE ? 'chest' : '1';
}
/** ...and back to the cards. */
export function notesOfFlag(flag: string | null): RefluxNote[] {
  if (flag === 'both') return [CHEST_PAIN_NOTE, GP_NOTE];
  if (flag === 'chest') return [CHEST_PAIN_NOTE];
  return flag === '1' ? [GP_NOTE] : [];
}

/** A heartburn entry, before it's saved. Severity 0 always has no tags. */
export type NewReflux = {
  loggedAt: Date;
  severity: Severity;
  tags: readonly RefluxTag[];
};

/** What the Log heartburn screen holds while you fill it in. */
export type RefluxForm = {
  /** null = none picked yet, so Save stays off. */
  severity: EpisodeSeverity | null;
  /** A Set: each tag at most once, O(1) to check or toggle. */
  tags: ReadonlySet<RefluxTag>;
};

export const EMPTY_REFLUX_FORM: RefluxForm = { severity: null, tags: new Set() };

/** True if the user has picked anything (decides "Discard this log?"). */
export function hasUnsavedRefluxChoices(form: RefluxForm): boolean {
  return form.severity !== null || form.tags.size > 0;
}

/** True if two forms have the same choices (edit mode: "changed anything?"). */
export function sameRefluxForm(a: RefluxForm, b: RefluxForm): boolean {
  if (a.severity !== b.severity || a.tags.size !== b.tags.size) return false;
  for (const t of a.tags) if (!b.tags.has(t)) return false;
  return true;
}

/**
 * A copy of the form with one tag switched on or off.
 * "Nothing helped" and the other "Anything help?" tags can't both be on:
 * ticking it clears the others in that group, and ticking any other clears
 * it. O(k).
 */
export function toggleRefluxTag(form: RefluxForm, tag: RefluxTag, on: boolean): RefluxForm {
  const tags = new Set(form.tags);
  if (!on) {
    tags.delete(tag);
    return { ...form, tags };
  }
  if (tag === 'nothing_helped') {
    for (const t of tags) if (TAG_GROUP.get(t) === 'help') tags.delete(t);
  } else if (TAG_GROUP.get(tag) === 'help') {
    tags.delete('nothing_helped');
  }
  tags.add(tag);
  return { ...form, tags };
}

/** Form -> an episode ready to save. Throws if no severity is picked (Save is off then). */
export function toNewReflux(form: RefluxForm, now: Date): NewReflux {
  if (form.severity === null) throw new Error('Pick how bad it was before saving.');
  return { loggedAt: now, severity: form.severity, tags: sortRefluxTags(form.tags) };
}

/** No heartburn: severity 0 and no tags, whatever the form held. */
export function noHeartburn(now: Date): NewReflux {
  return { loggedAt: now, severity: 0, tags: [] };
}

/** A saved entry's choices as a form. "No heartburn" (0) is an empty form. */
export function refluxFormOf(entry: { severity: Severity; tags: readonly RefluxTag[] }): RefluxForm {
  if (entry.severity === 0) return EMPTY_REFLUX_FORM;
  return { severity: entry.severity, tags: new Set(entry.tags) };
}

/** A severity as one short phrase: "No heartburn" or "3 · Uncomfortable". */
export function severityText(severity: Severity): string {
  return severity === 0 ? 'No heartburn' : `${severity} · ${SEVERITY_LABEL[severity]}`;
}

/**
 * The Saved screen's words: full sentences, no judgement. Gus cheers only
 * for "No heartburn"; an episode gets a calm, kind line.
 */
export function refluxSavedCopy(severity: Severity, redFlag: boolean): { heading: string; message: string } {
  if (redFlag) return { heading: 'Logged.', message: 'Thanks for logging it. Please read the note below.' };
  if (severity === 0) {
    return {
      heading: 'No heartburn, saved.',
      message: 'Logging good days too helps Gus see what is different on the bad ones.',
    };
  }
  return {
    heading: 'Heartburn logged.',
    message: "Sorry it's bothering you. Logging it helps Gus spot what sets it off.",
  };
}
