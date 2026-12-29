/**
 * @jest-environment node
 */
// Meal form rules (Stage 5, FR-02 #6).
import { describe, expect, it } from '@jest/globals';

import { mealFromRow, type MealRow } from '@/db/queries';
import {
  EMPTY_MEAL_FORM,
  hasUnsavedMealChoices,
  isMealTag,
  MAX_DESCRIPTION,
  MEAL_TAGS,
  MEAL_TYPE_LABEL,
  MEAL_TYPES,
  favouriteDetail,
  logAgainLabel,
  mealSavedCopy,
  mealTagLabel,
  sameMealForm,
  sortTags,
  tagsInGroup,
  toggleTag,
  toNewMeal,
  type MealForm,
} from '@/lib/meal';
import { mealEntryText } from '@/lib/today';

const NOW = new Date('2026-12-27T12:30:00.000Z');
const lunch: MealForm = { mealType: 'lunch', tags: new Set(['spicy', 'dairy']), description: '' };

describe('the tag list (TC-FR02-01)', () => {
  it('has the 16 wireframe tags plus large meal and lying down within 3h, each key once', () => {
    expect(MEAL_TAGS).toHaveLength(18);
    expect(new Set(MEAL_TAGS.map((t) => t.key)).size).toBe(18);
    expect(MEAL_TAGS.map((t) => t.key)).toEqual(expect.arrayContaining(['large_meal', 'lying_down_3h']));
  });

  it('keys never contain a comma (tags are read back comma-separated)', () => {
    for (const t of MEAL_TAGS) expect(t.key).not.toContain(',');
  });

  it('knows its own tags and their labels', () => {
    expect(isMealTag('spicy')).toBe(true);
    expect(isMealTag('pizza')).toBe(false);
    expect(mealTagLabel('lying_down_3h')).toBe('Lay down within 3 hours after');
  });

  it('puts food and drink under "contents", and large meal / lying down under "about"', () => {
    expect(tagsInGroup('contents')).toHaveLength(16);
    expect(tagsInGroup('contents').map((t) => t.key)).toEqual(expect.arrayContaining(['caffeine', 'alcohol']));
    expect(tagsInGroup('about').map((t) => t.key)).toEqual(['large_meal', 'lying_down_3h']);
  });

  it('sorts tags into screen order', () => {
    expect(sortTags(['mint', 'dairy', 'spicy'])).toEqual(['dairy', 'spicy', 'mint']);
  });
});

describe('toNewMeal (TC-FR02-01)', () => {
  it('needs a meal type (SAVE MEAL is off without one)', () => {
    expect(() => toNewMeal(EMPTY_MEAL_FORM, NOW)).toThrow(/meal type/);
  });

  it('keeps the type and tags (in screen order) and the time', () => {
    expect(toNewMeal(lunch, NOW)).toEqual({ loggedAt: NOW, mealType: 'lunch', tags: ['dairy', 'spicy'], description: null });
  });

  it('trims the description, stores a blank one as null, and cuts a very long one', () => {
    expect(toNewMeal({ ...lunch, description: '  chicken curry  ' }, NOW).description).toBe('chicken curry');
    expect(toNewMeal({ ...lunch, description: '   ' }, NOW).description).toBeNull();
    expect(toNewMeal({ ...lunch, description: 'x'.repeat(MAX_DESCRIPTION + 50) }, NOW).description).toHaveLength(MAX_DESCRIPTION);
  });

  it('TC-FR02-03 "lying down within 3h" is saved like any other tag', () => {
    const meal = toNewMeal({ ...lunch, tags: new Set(['lying_down_3h']) }, NOW);
    expect(meal.tags).toEqual(['lying_down_3h']);
  });
});

describe('form rules (TC-EN03-04 for meals)', () => {
  it.each([
    ['empty', EMPTY_MEAL_FORM, false],
    ['type only', { ...EMPTY_MEAL_FORM, mealType: 'snack' }, true],
    ['tag only', { ...EMPTY_MEAL_FORM, tags: new Set(['fruit']) }, true],
    ['description only', { ...EMPTY_MEAL_FORM, description: 'toast' }, true],
    ['spaces only', { ...EMPTY_MEAL_FORM, description: '   ' }, false],
  ] as const)('hasUnsavedMealChoices: %s -> %s', (_n, form, expected) => {
    expect(hasUnsavedMealChoices(form as MealForm)).toBe(expected);
  });

  it('sameMealForm spots any change, and ignores spaces around the description', () => {
    expect(sameMealForm(lunch, { ...lunch, tags: new Set(['dairy', 'spicy']) })).toBe(true);
    expect(sameMealForm(lunch, { ...lunch, description: '  ' })).toBe(true);
    expect(sameMealForm(lunch, { ...lunch, mealType: 'dinner' })).toBe(false);
    expect(sameMealForm(lunch, { ...lunch, tags: new Set(['dairy']) })).toBe(false);
    expect(sameMealForm(lunch, { ...lunch, tags: new Set(['dairy', 'mint']) })).toBe(false);
    expect(sameMealForm(lunch, { ...lunch, description: 'curry' })).toBe(false);
  });

  it('toggleTag returns a new form and leaves the old one alone', () => {
    const on = toggleTag(lunch, 'mint', true);
    expect(on.tags.has('mint')).toBe(true);
    expect(lunch.tags.has('mint')).toBe(false);
    expect(toggleTag(on, 'mint', false).tags.has('mint')).toBe(false);
  });
});

describe('words', () => {
  it('a favourite\'s second line and LOG IT label: meal type and tag names (TC-FR02-06)', () => {
    expect(favouriteDetail('breakfast', ['dairy', 'fruit'])).toBe('Breakfast · Dairy, Fruit');
    expect(favouriteDetail('snack', ['lying_down_3h'])).toBe('Snack · Lay down within 3 hours after');
    expect(favouriteDetail('dinner', [])).toBe('Dinner · no tags');
    // Two "Toast" meals with different tags read differently, on screen and to TalkBack.
    expect(logAgainLabel('Toast', 'breakfast', ['dairy'])).toBe('Log Toast again, as Breakfast, with Dairy');
    expect(logAgainLabel('Toast', 'breakfast', ['gluten'])).toBe('Log Toast again, as Breakfast, with Gluten');
    expect(logAgainLabel('Toast', 'snack', [])).toBe('Log Toast again, as Snack, no tags');
  });

  it('every meal type has its label, the same on Log meal and everywhere else', () => {
    expect(MEAL_TYPE_LABEL).toEqual({ breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' });
    for (const t of MEAL_TYPES) expect(MEAL_TYPE_LABEL[t.key]).toBe(t.label);
  });

  it('Saved says which meal, in full sentences', () => {
    expect(mealSavedCopy('lunch')).toEqual({
      heading: 'Lunch saved.',
      message: 'Logging meals helps Gus spot which foods go with how your gut feels.',
    });
  });

  it('the timeline shows the type, then tags and description', () => {
    expect(mealEntryText({ mealType: 'dinner', tags: ['spicy', 'large_meal'], description: 'curry' })).toEqual({
      title: 'Dinner',
      detail: 'Spicy, Large meal · curry',
    });
    expect(mealEntryText({ mealType: 'snack', tags: [], description: null })).toEqual({ title: 'Snack', detail: null });
  });
});

describe('mealFromRow', () => {
  const row: MealRow = {
    id: 'm',
    logged_at: '2026-12-27T12:30:00.000Z',
    utc_offset_min: 0,
    meal_type: 'lunch',
    description: null,
    deleted_at: null,
    tags: 'spicy,dairy,from-a-newer-app',
  };
  it('reads tags in screen order and skips ones this version does not know', () => {
    expect(mealFromRow(row).tags).toEqual(['dairy', 'spicy']);
  });
  it('no tags -> empty list; deleted_at -> deleted', () => {
    expect(mealFromRow({ ...row, tags: null, deleted_at: 'x' })).toMatchObject({ tags: [], deleted: true });
  });
});
