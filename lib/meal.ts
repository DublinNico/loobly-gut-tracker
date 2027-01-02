// Meal log types and form rules (Stage 5, FR-02 #6). Pure: no React, no database.

import type { T } from '@/lib/i18n/translate';

/** The four meal types, in screen order. */
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export const MEAL_TYPES: readonly MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

/** A meal type's name as shown to the user. O(1). */
export const mealTypeLabel = (t: T, type: MealType): string => t(`mealTypes.${type}`);

/**
 * The meal tags, in screen order, in two groups:
 * - 'contents': what was in the food and drink (the wireframe's 16)
 * - 'about': facts about the meal itself, the two reflux triggers from
 *   CLAUDE.md (large meal, lying down within 3h of eating)
 * The key is what's stored in meal_tag.tag, so never rename a key once
 * released; its words are in the language files (mealTags). New tags need no migration.
 */
export const MEAL_TAGS = [
  { key: 'dairy', group: 'contents' },
  { key: 'gluten', group: 'contents' },
  { key: 'spicy', group: 'contents' },
  { key: 'fried_fatty', group: 'contents' },
  { key: 'alcohol', group: 'contents' },
  { key: 'caffeine', group: 'contents' },
  { key: 'high_fibre', group: 'contents' },
  { key: 'onion_garlic', group: 'contents' },
  { key: 'beans_lentils', group: 'contents' },
  { key: 'sweeteners', group: 'contents' },
  { key: 'processed', group: 'contents' },
  { key: 'fruit', group: 'contents' },
  { key: 'chocolate', group: 'contents' },
  { key: 'citrus_tomato', group: 'contents' },
  { key: 'fizzy', group: 'contents' },
  { key: 'mint', group: 'contents' },
  // "None of these" (#56): a plain meal is still a known answer, not a blank.
  // It can't be ticked together with a food or drink tag (toggleTag).
  { key: 'none_of_these', group: 'contents' },
  { key: 'large_meal', group: 'about' },
  { key: 'lying_down_3h', group: 'about' },
] as const;

/** One tag key. `typeof MEAL_TAGS[number]['key']` = the union of the keys above. */
export type MealTag = (typeof MEAL_TAGS)[number]['key'];

/** Which heading a tag sits under on Log meal. */
export type MealTagGroup = (typeof MEAL_TAGS)[number]['group'];

/** The tags of one group, in screen order. */
export const tagsInGroup = (group: MealTagGroup) => MEAL_TAGS.filter((t) => t.group === group);

/** The "None of these" tag (#56): a meal known to contain no listed food or drink. */
export const NONE_OF_THESE = 'none_of_these' satisfies MealTag;
/** Every food/drink tag, "None of these" included: one of them is needed to save (#56). */
const CONTENT_TAGS: ReadonlySet<MealTag> = new Set(tagsInGroup('contents').map((t) => t.key));

const TAG_KEYS: ReadonlySet<string> = new Set(MEAL_TAGS.map((t) => t.key));

/** True if `tag` is one of ours (guards text read back from the database). O(1). */
export function isMealTag(tag: string): tag is MealTag {
  return TAG_KEYS.has(tag);
}

/** The user-facing name of a tag, as on its chip. O(1). */
export function mealTagLabel(t: T, tag: MealTag): string {
  return t(`mealTags.${tag}`);
}

/**
 * A tag's name away from the tag list (Today, favourites, TalkBack): there
 * "None of these" wouldn't say none of what, so it reads "Nothing listed" (#56).
 */
export function mealTagShortLabel(t: T, tag: MealTag): string {
  return tag === 'none_of_these' ? t('logMeal.nothingListed') : mealTagLabel(t, tag);
}

/** "Dairy, Fruit". O(k). */
export function mealTagNames(t: T, tags: readonly MealTag[]): string {
  return tags.map((tag) => mealTagShortLabel(t, tag)).join(', ');
}

/** Tags in screen order (sets have no order of their own). O(19). */
export function sortTags(tags: Iterable<MealTag>): MealTag[] {
  const have = new Set(tags);
  return MEAL_TAGS.map((t) => t.key).filter((k) => have.has(k));
}

/** A new meal, before it's saved. */
export type NewMeal = {
  loggedAt: Date;
  mealType: MealType;
  tags: readonly MealTag[];
  /** Trimmed; null when blank. */
  description: string | null;
};

/** What the Log meal screen holds while you fill it in. */
export type MealForm = {
  /** null = none picked yet, so Save meal stays off. */
  mealType: MealType | null;
  /** A Set: each tag at most once, O(1) to check or toggle. */
  tags: ReadonlySet<MealTag>;
  description: string;
};

export const EMPTY_MEAL_FORM: MealForm = { mealType: null, tags: new Set(), description: '' };

/** Longest description we keep (a short note, not a diary). */
export const MAX_DESCRIPTION = 200;

/** True if the user has picked or typed anything (decides "Discard this log?"). */
export function hasUnsavedMealChoices(form: MealForm): boolean {
  return form.mealType !== null || form.tags.size > 0 || form.description.trim() !== '';
}

/** True if two forms have the same choices (edit mode: "changed anything?"). */
export function sameMealForm(a: MealForm, b: MealForm): boolean {
  if (a.mealType !== b.mealType || a.description.trim() !== b.description.trim()) return false;
  if (a.tags.size !== b.tags.size) return false;
  for (const t of a.tags) if (!b.tags.has(t)) return false;
  return true;
}

/** A copy of the form with one tag switched on or off (never changes the original). */
export function toggleTag(form: MealForm, tag: MealTag, on: boolean): MealForm {
  const tags = new Set(form.tags);
  if (on) {
    // "None of these" and the food/drink tags rule each other out (#56).
    if (tag === NONE_OF_THESE) {
      for (const t of CONTENT_TAGS) tags.delete(t);
    } else if (CONTENT_TAGS.has(tag)) {
      tags.delete(NONE_OF_THESE);
    }
    tags.add(tag);
  } else tags.delete(tag);
  return { ...form, tags };
}

/**
 * True if the form says what was IN the meal: at least one food or drink tag,
 * or "None of these" (#56). "Dinner" alone, a description alone, or only
 * "Large meal" / "Lay down within 3 hours after" don't: Insights needs the
 * contents. O(k), k = tags ticked.
 */
export function hasMealContents(form: MealForm): boolean {
  return hasContentTag(form.tags);
}

/**
 * True if these tags say what was in a meal (a food/drink tag or "None of
 * these"). The one test for "contents known", shared by Save meal, Log it and
 * Insights, so no path can disagree (stage review, #56). O(k).
 */
export function hasContentTag(tags: Iterable<string>): boolean {
  for (const t of tags) if (CONTENT_TAGS.has(t as MealTag)) return true;
  return false;
}

/** What's still missing before Save meal works: the meal type, then the contents; null = ready. */
export function mealSaveBlock(form: MealForm): 'type' | 'contents' | null {
  if (form.mealType === null) return 'type';
  if (!hasMealContents(form)) return 'contents';
  return null;
}

/** Form -> a meal ready to save. Throws if no meal type or no contents (Save meal is off then). */
export function toNewMeal(form: MealForm, now: Date): NewMeal {
  if (form.mealType === null) throw new Error('Pick a meal type before saving.');
  if (!hasMealContents(form)) throw new Error('Tick what was in it before saving.');
  const description = form.description.trim().slice(0, MAX_DESCRIPTION);
  return { loggedAt: now, mealType: form.mealType, tags: sortTags(form.tags), description: description || null };
}

/**
 * A past meal's second line on Log meal: the type and the tag NAMES, e.g.
 * "Breakfast · Dairy, Fruit" or "Snack · no tags". Names, not a count, so two
 * "Toast" meals with different tags can be told apart (PR #48 review). O(k).
 */
export function favouriteDetail(t: T, mealType: MealType, tags: readonly MealTag[]): string {
  const names = tags.length === 0 ? t('logMeal.noTags') : mealTagNames(t, tags);
  return `${mealTypeLabel(t, mealType)} · ${names}`;
}

/**
 * Log it's screen-reader label: name, type and tags, e.g. "Log Toast again, as
 * Breakfast, with Dairy, Gluten". A pick saved before #56 with no food/drink
 * tag fills the form instead, and the label says so.
 */
export function logAgainLabel(t: T, name: string, mealType: MealType, tags: readonly MealTag[]): string {
  const type = mealTypeLabel(t, mealType);
  if (!hasContentTag(tags)) return t('logMeal.fillInSpoken', { name, type });
  return t('logMeal.logAgainSpoken', { name, type, tags: mealTagNames(t, tags) });
}

/** The Saved screen's words for a meal: full sentences, no judgement. */
export function mealSavedCopy(t: T, mealType: MealType): { heading: string; message: string } {
  return {
    heading: t('saved.mealTitle', { type: mealTypeLabel(t, mealType) }),
    message: t('saved.meal'),
  };
}
