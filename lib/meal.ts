// Meal log types and form rules (Stage 5, FR-02 #6). Pure: no React, no database.

/** The four meal types, in screen order. */
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export const MEAL_TYPES: readonly { key: MealType; label: string }[] = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'snack', label: 'Snack' },
];

/** A meal type's name as shown to the user, built from MEAL_TYPES so the words live in one place. */
export const MEAL_TYPE_LABEL = Object.fromEntries(MEAL_TYPES.map((t) => [t.key, t.label])) as Record<MealType, string>;

/**
 * The meal tags, in screen order, in two groups:
 * - 'contents': what was in the food and drink (the wireframe's 16)
 * - 'about': facts about the meal itself, the two reflux triggers from
 *   CLAUDE.md (large meal, lying down within 3h of eating)
 * The key is what's stored in meal_tag.tag, so never rename a key once
 * released; change only the label. New tags need no migration.
 */
export const MEAL_TAGS = [
  { key: 'dairy', label: 'Dairy', group: 'contents' },
  { key: 'gluten', label: 'Gluten', group: 'contents' },
  { key: 'spicy', label: 'Spicy', group: 'contents' },
  { key: 'fried_fatty', label: 'Fried / fatty', group: 'contents' },
  { key: 'alcohol', label: 'Alcohol', group: 'contents' },
  { key: 'caffeine', label: 'Caffeine', group: 'contents' },
  { key: 'high_fibre', label: 'High-fibre', group: 'contents' },
  { key: 'onion_garlic', label: 'Onion / garlic', group: 'contents' },
  { key: 'beans_lentils', label: 'Beans / lentils', group: 'contents' },
  { key: 'sweeteners', label: 'Sweeteners', group: 'contents' },
  { key: 'processed', label: 'Processed', group: 'contents' },
  { key: 'fruit', label: 'Fruit', group: 'contents' },
  { key: 'chocolate', label: 'Chocolate', group: 'contents' },
  { key: 'citrus_tomato', label: 'Citrus / tomato', group: 'contents' },
  { key: 'fizzy', label: 'Fizzy drinks', group: 'contents' },
  { key: 'mint', label: 'Mint', group: 'contents' },
  { key: 'large_meal', label: 'Large meal', group: 'about' },
  { key: 'lying_down_3h', label: 'Lay down within 3 hours after', group: 'about' },
] as const;

/** One tag key. `typeof MEAL_TAGS[number]['key']` = the union of the keys above. */
export type MealTag = (typeof MEAL_TAGS)[number]['key'];

/** Which heading a tag sits under on Log meal. */
export type MealTagGroup = (typeof MEAL_TAGS)[number]['group'];

/** The tags of one group, in screen order. */
export const tagsInGroup = (group: MealTagGroup) => MEAL_TAGS.filter((t) => t.group === group);

const TAG_KEYS: ReadonlySet<string> = new Set(MEAL_TAGS.map((t) => t.key));
const TAG_LABEL = new Map<string, string>(MEAL_TAGS.map((t) => [t.key, t.label]));

/** True if `tag` is one of ours (guards text read back from the database). O(1). */
export function isMealTag(tag: string): tag is MealTag {
  return TAG_KEYS.has(tag);
}

/** The user-facing name of a tag. O(1). */
export function mealTagLabel(tag: MealTag): string {
  return TAG_LABEL.get(tag) ?? tag;
}

/** Tags in screen order (sets have no order of their own). O(18). */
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
  /** null = none picked yet, so SAVE MEAL stays off. */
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
  if (on) tags.add(tag);
  else tags.delete(tag);
  return { ...form, tags };
}

/** Form -> a meal ready to save. Throws if no meal type is picked (SAVE MEAL is off then). */
export function toNewMeal(form: MealForm, now: Date): NewMeal {
  if (form.mealType === null) throw new Error('Pick a meal type before saving.');
  const description = form.description.trim().slice(0, MAX_DESCRIPTION);
  return { loggedAt: now, mealType: form.mealType, tags: sortTags(form.tags), description: description || null };
}

/**
 * A past meal's second line on Log meal: the type and the tag NAMES, e.g.
 * "Breakfast · Dairy, Fruit" or "Snack · no tags". Names, not a count, so two
 * "Toast" meals with different tags can be told apart (PR #48 review). O(k).
 */
export function favouriteDetail(mealType: MealType, tags: readonly MealTag[]): string {
  const names = tags.length === 0 ? 'no tags' : tags.map(mealTagLabel).join(', ');
  return `${MEAL_TYPE_LABEL[mealType]} · ${names}`;
}

/** LOG IT's screen-reader label: name, type and tags, e.g. "Log Toast again, as Breakfast, with Dairy, Gluten". */
export function logAgainLabel(name: string, mealType: MealType, tags: readonly MealTag[]): string {
  const withTags = tags.length === 0 ? 'no tags' : `with ${tags.map(mealTagLabel).join(', ')}`;
  return `Log ${name} again, as ${MEAL_TYPE_LABEL[mealType]}, ${withTags}`;
}

/** The Saved screen's words for a meal: full sentences, no judgement. */
export function mealSavedCopy(mealType: MealType): { heading: string; message: string } {
  return {
    heading: `${MEAL_TYPE_LABEL[mealType]} saved.`,
    message: 'Logging meals helps Gus spot which foods go with how your gut feels.',
  };
}
