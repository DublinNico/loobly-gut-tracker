// Heartburn / reflux log types and form rules (Stage 6, FR-03 #7).
// Pure: no React, no database.
//
// Severity: 1-5 is an episode (Mild ... Severe). 0 is "No heartburn": it logs
// the day as checked (so symptom-free days count in Insights) but is never
// counted as an episode (CLAUDE.md).

import type { T } from '@/lib/i18n/translate';

/** 0 = "No heartburn", 1-5 = an episode. */
export type Severity = 0 | 1 | 2 | 3 | 4 | 5;

/** The severities you can pick on the screen (0 has its own button). */
export type EpisodeSeverity = Exclude<Severity, 0>;

export const EPISODE_SEVERITIES: readonly EpisodeSeverity[] = [1, 2, 3, 4, 5];

/** The words for each severity (CLAUDE.md). */
export const severityLabel = (t: T, severity: EpisodeSeverity): string => t(`severity.level${severity}`);

/**
 * The tags, in screen order, in three groups (LogReflux wireframe):
 * - 'feel':  what you felt (symptoms)
 * - 'start': when it started
 * - 'help':  what helped
 * Food triggers (spicy, alcohol, lying down within 3h of eating...) are NOT
 * here: they're on Log meal, and Insights links heartburn to the meals in the
 * 3 hours before (Stage 6 decision), so nothing is asked twice.
 * The key is what's stored in reflux_tag.tag, so never rename a key once
 * released; its words are in the language files (refluxTags). New tags need no migration.
 */
export const REFLUX_TAGS = [
  { key: 'burning_chest', group: 'feel' },
  { key: 'chest_pain', group: 'feel' },
  { key: 'sour_taste', group: 'feel' },
  { key: 'food_coming_up', group: 'feel' },
  { key: 'burping', group: 'feel' },
  { key: 'bloating', group: 'feel' },
  { key: 'sore_throat_cough', group: 'feel' },
  { key: 'nausea', group: 'feel' },
  { key: 'trouble_swallowing', group: 'feel' },
  { key: 'vomiting', group: 'feel' },
  { key: 'after_eating', group: 'start' },
  { key: 'lying_down', group: 'start' },
  { key: 'bending_over', group: 'start' },
  { key: 'woke_me_up', group: 'start' },
  { key: 'stressed', group: 'start' },
  { key: 'antacid', group: 'help' },
  { key: 'prescribed_medicine', group: 'help' },
  { key: 'water_milk', group: 'help' },
  // "Nothing helped", not "Nothing": Today lists tags without their
  // headings, where "Nothing" would read as "felt nothing" (stage review).
  { key: 'nothing_helped', group: 'help' },
] as const;

/** One tag key. */
export type RefluxTag = (typeof REFLUX_TAGS)[number]['key'];

/** Which heading a tag sits under. */
export type RefluxTagGroup = (typeof REFLUX_TAGS)[number]['group'];

/** The tags of one group, in screen order. */
export const refluxTagsInGroup = (group: RefluxTagGroup) => REFLUX_TAGS.filter((t) => t.group === group);

const TAG_KEYS: ReadonlySet<string> = new Set(REFLUX_TAGS.map((t) => t.key));
const TAG_GROUP = new Map<string, RefluxTagGroup>(REFLUX_TAGS.map((t) => [t.key, t.group]));

/** True if `tag` is one of ours (guards text read back from the database). O(1). */
export function isRefluxTag(tag: string): tag is RefluxTag {
  return TAG_KEYS.has(tag);
}

/** The user-facing name of a tag. O(1). */
export function refluxTagLabel(t: T, tag: RefluxTag): string {
  return t(`refluxTags.${tag}`);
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

/** A card's name. Its words are in the language files, under `safety`. */
export type RefluxNote = 'chestPain' | 'refluxGp';

/** The cards these tags need: chest pain first (it can't wait), then the GP one. O(k). */
export function refluxNotes(tags: Iterable<RefluxTag>): RefluxNote[] {
  const flags = [...tags].filter((t) => REFLUX_RED_FLAGS.has(t));
  const notes: RefluxNote[] = [];
  if (flags.includes('chest_pain')) notes.push('chestPain');
  if (flags.some((t) => t !== 'chest_pain')) notes.push('refluxGp');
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
  return notes[0] === 'chestPain' ? 'chest' : '1';
}
/** ...and back to the cards. */
export function notesOfFlag(flag: string | null): RefluxNote[] {
  if (flag === 'both') return ['chestPain', 'refluxGp'];
  if (flag === 'chest') return ['chestPain'];
  return flag === '1' ? ['refluxGp'] : [];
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
export function severityText(t: T, severity: Severity): string {
  return severity === 0 ? t('entry.noHeartburn') : `${severity} · ${severityLabel(t, severity)}`;
}

/**
 * The Saved screen's words: full sentences, no judgement. Gus cheers only
 * for "No heartburn"; an episode gets a calm, kind line.
 */
export function refluxSavedCopy(t: T, severity: Severity, redFlag: boolean): { heading: string; message: string } {
  if (redFlag) return { heading: t('saved.logged'), message: t('saved.readNote') };
  if (severity === 0) {
    return {
      heading: t('saved.noHeartburnTitle'),
      message: t('saved.noHeartburn'),
    };
  }
  return {
    heading: t('saved.heartburnTitle'),
    message: t('saved.heartburn'),
  };
}
