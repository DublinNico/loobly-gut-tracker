/**
 * @jest-environment node
 */
// Meal form rules (Stage 5, FR-02 #6).
import { describe, expect, it } from '@jest/globals';

import { mealFromRow, type MealRow } from '@/db/queries';
import { makeT } from '@/lib/i18n/translate';
import {
  EMPTY_MEAL_FORM,
  hasMealContents,
  hasUnsavedMealChoices,
  mealSaveBlock,
  isMealTag,
  MAX_DESCRIPTION,
  MEAL_TAGS,
  MEAL_TYPES,
  favouriteDetail,
  hasContentTag,
  logAgainLabel,
  mealSavedCopy,
  mealTagLabel,
  mealTypeLabel,
  sameMealForm,
  sortTags,
  tagsInGroup,
  toggleTag,
  toNewMeal,
  type MealForm,
} from '@/lib/meal';
import { mealEntryText } from '@/lib/today';

const t = makeT('en');

const NOW = new Date('2026-12-27T12:30:00.000Z');
const lunch: MealForm = { mealType: 'lunch', tags: new Set(['spicy', 'dairy']), description: '' };

describe('the tag list (TC-FR02-01)', () => {
  it('has the 16 wireframe tags, None of these, large meal and lying down within 3h, each key once', () => {
    expect(MEAL_TAGS).toHaveLength(19); // + "None of these" (#56)
    expect(new Set(MEAL_TAGS.map((t) => t.key)).size).toBe(19);
    expect(MEAL_TAGS.map((t) => t.key)).toEqual(expect.arrayContaining(['large_meal', 'lying_down_3h']));
  });

  it('keys never contain a comma (tags are read back comma-separated)', () => {
    for (const t of MEAL_TAGS) expect(t.key).not.toContain(',');
  });

  it('knows its own tags and their labels', () => {
    expect(isMealTag('spicy')).toBe(true);
    expect(isMealTag('pizza')).toBe(false);
    expect(mealTagLabel(t, 'lying_down_3h')).toBe('Lay down within 3 hours after');
  });

  it('puts food and drink under "contents", and large meal / lying down under "about"', () => {
    expect(tagsInGroup('contents')).toHaveLength(17);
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
    const meal = toNewMeal({ ...lunch, tags: new Set(['lying_down_3h', 'fruit']) }, NOW);
    expect(meal.tags).toContain('lying_down_3h');
  });

  it('TC-FR02-10 refuses a meal with no contents (just "Dinner", even with a description)', () => {
    expect(() => toNewMeal({ mealType: 'dinner', tags: new Set(), description: 'pasta' }, NOW)).toThrow(/what was in it/);
  });
});

describe('a meal needs its contents (#56, TC-FR02-10)', () => {
  const dinner: MealForm = { mealType: 'dinner', tags: new Set(), description: '' };
  // EP: nothing / type only / a description only / an "about" tag only / a food tag / "None of these".
  it.each([
    ['nothing picked', EMPTY_MEAL_FORM, false, 'type'],
    ['type only', dinner, false, 'contents'],
    ['type + a description only', { ...dinner, description: 'pasta' }, false, 'contents'],
    ['type + only "Large meal"', { ...dinner, tags: new Set(['large_meal']) }, false, 'contents'],
    ['type + only "Lay down within 3 hours after"', { ...dinner, tags: new Set(['lying_down_3h']) }, false, 'contents'],
    ['type + one food tag', { ...dinner, tags: new Set(['dairy']) }, true, null],
    ['type + "None of these"', { ...dinner, tags: new Set(['none_of_these']) }, true, null],
    ['contents but no type', { ...EMPTY_MEAL_FORM, tags: new Set(['dairy']) }, true, 'type'],
  ] as const)('%s', (_name, form, contents, block) => {
    expect(hasMealContents(form as MealForm)).toBe(contents);
    expect(mealSaveBlock(form as MealForm)).toBe(block);
  });

  it('"None of these" clears the food tags, and a food tag clears "None of these" ("Large meal" stays)', () => {
    const f: MealForm = { mealType: 'dinner', tags: new Set(['dairy', 'spicy', 'large_meal']), description: '' };
    const none = toggleTag(f, 'none_of_these', true);
    expect([...none.tags].sort()).toEqual(['large_meal', 'none_of_these']);
    const back = toggleTag(none, 'fruit', true);
    expect([...back.tags].sort()).toEqual(['fruit', 'large_meal']);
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
    expect(favouriteDetail(t, 'breakfast', ['dairy', 'fruit'])).toBe('Breakfast · Dairy, Fruit');
    expect(favouriteDetail(t, 'snack', ['lying_down_3h'])).toBe('Snack · Lay down within 3 hours after');
    expect(favouriteDetail(t, 'dinner', [])).toBe('Dinner · no tags');
    // Two "Toast" meals with different tags read differently, on screen and to TalkBack.
    expect(logAgainLabel(t, 'Toast', 'breakfast', ['dairy'])).toBe('Log Toast again, as Breakfast, with Dairy');
    expect(logAgainLabel(t, 'Toast', 'breakfast', ['gluten'])).toBe('Log Toast again, as Breakfast, with Gluten');
    // Saved before #56 with no food/drink tag: LOG IT fills the form, and says so.
    expect(logAgainLabel(t, 'Toast', 'snack', [])).toBe('Fill in Toast, as Snack, then tick what was in it');
    expect(logAgainLabel(t, 'Toast', 'snack', ['large_meal'])).toBe('Fill in Toast, as Snack, then tick what was in it');
  });

  it('TC-FR02-13 "None of these" reads "Nothing listed" away from the tag list (Today, favourites, TalkBack)', () => {
    expect(favouriteDetail(t, 'dinner', ['none_of_these', 'large_meal'])).toBe('Dinner · Nothing listed, Large meal');
    expect(logAgainLabel(t, 'Rice', 'dinner', ['none_of_these'])).toBe('Log Rice again, as Dinner, with Nothing listed');
    expect(mealEntryText(t, { mealType: 'dinner', tags: ['none_of_these'], description: 'rice' }).detail).toBe(
      'Nothing listed · rice',
    );
  });

  // EP: none / only "about" tags / a food tag / "None of these".
  it.each([
    [[], false],
    [['large_meal', 'lying_down_3h'], false],
    [['large_meal', 'dairy'], true],
    [['none_of_these'], true],
  ] as const)('TC-FR02-13 hasContentTag(%j) -> %s (the one check SAVE MEAL, LOG IT and Insights share)', (tags, expected) => {
    expect(hasContentTag(tags)).toBe(expected);
  });

  it('every meal type has its label, the same on Log meal and everywhere else', () => {
    expect(MEAL_TYPES.map((type) => mealTypeLabel(t, type))).toEqual(['Breakfast', 'Lunch', 'Dinner', 'Snack']);
  });

  it('Saved says which meal, in full sentences', () => {
    expect(mealSavedCopy(t, 'lunch')).toEqual({
      heading: 'Lunch saved.',
      message: 'Logging meals helps Gus spot which foods go with how your gut feels.',
    });
  });

  it('the timeline shows the type, then tags and description', () => {
    expect(mealEntryText(t, { mealType: 'dinner', tags: ['spicy', 'large_meal'], description: 'curry' })).toEqual({
      title: 'Dinner',
      detail: 'Spicy, Large meal · curry',
      // The row is named after the description, if there is one.
      name: 'curry',
      more: 'Dinner · Spicy, Large meal',
    });
    expect(mealEntryText(t, { mealType: 'snack', tags: [], description: null })).toEqual({ title: 'Snack', detail: null, name: 'Snack', more: null });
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
