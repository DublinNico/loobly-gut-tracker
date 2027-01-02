// =============================================================================
// Integration test: every screen in Irish (EN-06, FR-30)
// -----------------------------------------------------------------------------
// Opens each real screen on a phone set to Irish, with real SQL on an in-memory
// SQLite, and reads every word on it, including TalkBack's labels, hints and
// actions. A word that is only in the English file (e.g. "today") fails the test.
// =============================================================================
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentType } from 'react';
import { AppState, Dimensions, StyleSheet, type AppStateStatus } from 'react-native';

import HistoryScreen from '@/app/(tabs)/history';
import TodayScreen from '@/app/(tabs)/index';
import InsightsScreen from '@/app/(tabs)/insights';
import MedicinesScreen from '@/app/(tabs)/medicines';
import NotFoundScreen from '@/app/+not-found';
import CheckInScreen from '@/app/check-in';
import IntroScreen from '@/app/intro';
import LogMealScreen from '@/app/log-meal';
import LogRefluxScreen from '@/app/log-reflux';
import LogStoolScreen from '@/app/log-stool';
import SavedScreen from '@/app/saved';
import PatternMealsScreen from '@/app/pattern-meals';
import SettingsScreen from '@/app/settings';
import { insertMeal, insertReflux, insertStool, insertWater, saveCheckIn } from '@/db/db';
import { LanguageProvider } from '@/hooks/useLanguage';
import { en } from '@/lib/i18n/en';
import { ga } from '@/lib/i18n/ga';
import { makeT } from '@/lib/i18n/translate';
import { NO_SYMPTOMS } from '@/lib/stool';
import { createTestDb, type TestDb } from '@/tests/helpers/nodeSqliteDb';

type Params = Record<string, string>;
const mockState: { db: TestDb | null; params: Params } = { db: null, params: {} };
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockState.db!.asExpo }));
jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react') as typeof import('react');
  return {
    router: { push: jest.fn(), back: jest.fn(), replace: jest.fn() },
    useLocalSearchParams: () => mockState.params,
    useFocusEffect: (effect: () => void) => React.useEffect(effect, [effect]),
    usePreventRemove: () => {},
    Redirect: () => null,
    Stack: { Screen: () => null },
    Link: ({ children }: { children: React.ReactNode }) => children,
  };
});
jest.mock('@react-native-community/datetimepicker', () => ({ DateTimePickerAndroid: { open: jest.fn() } }));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success' },
}));
jest.mock('@/db/key', () => ({ DB_KEY_PATTERN: /^[0-9a-f]{64}$/, getOrCreateDbKey: jest.fn() }));
let mockUuid = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${++mockUuid}` }));
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: jest.fn() }));
let mockPhone = 'ga';
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: mockPhone }] }));

// ---- Reading the screen ---------------------------------------------------------
const wordsOf = (text: string) => text.toLowerCase().match(/[a-záéíóú']{2,}/g) ?? [];
const textsOf = (node: unknown): string[] => (typeof node === 'string' ? [node] : Object.values(node as object).flatMap(textsOf));
/** A gap's name, {count}, isn't a word. */
const vocabulary = (file: object) => new Set(textsOf(file).flatMap((text) => wordsOf(text.replace(/\{\w+\}/g, ' '))));
const irish = vocabulary(ga);
/** The dev-only gallery button on Today, and a language's own name, stay as they are. */
const SAME_IN_BOTH = new Set(['english']);
const onlyEnglish = new Set([...vocabulary(en)].filter((word) => !irish.has(word) && !SAME_IN_BOTH.has(word)));

type Node = { props: Record<string, unknown>; children: (Node | string)[] | null } | string;
/** Every text a user can see or hear. O(n) for n elements. */
function heard(node: Node | Node[] | null): string[] {
  if (node === null) return [];
  if (typeof node === 'string') return [node];
  if (Array.isArray(node)) return node.flatMap(heard);
  const { accessibilityLabel, accessibilityHint, placeholder, accessibilityActions } = node.props;
  const actions = ((accessibilityActions ?? []) as { label?: string }[]).map((action) => action.label);
  const own = [accessibilityLabel, accessibilityHint, placeholder, ...actions].filter((text): text is string => typeof text === 'string');
  return [...own, ...(node.children ?? []).flatMap(heard)];
}
function expectIrish() {
  const texts = heard(screen.toJSON() as Node | Node[] | null).filter((text) => !/gallery|^Development only/i.test(text));
  expect(texts.length).toBeGreaterThan(0);
  expect(texts.filter((text) => wordsOf(text).some((word) => onlyEnglish.has(word)))).toEqual([]);
  expect(texts.filter((text) => /\{\w+\}/.test(text))).toEqual([]); // every gap is filled in
  return texts;
}

async function open(Screen: ComponentType, params: Params = {}) {
  mockState.params = params;
  await render(
    <LanguageProvider>
      <Screen />
    </LanguageProvider>,
  );
  for (let i = 0; i < 5; i++) await act(async () => {}); // let the database answer
}
const press = async (role: 'button' | 'radio' | 'checkbox', name: string | RegExp) => {
  await fireEvent.press(screen.getByRole(role, { name }));
  await act(async () => {});
};
const starts = (text: string) => new RegExp(`^${text}`);

// ---- A phone with a bit of everything on it -----------------------------------------
const db = () => mockState.db!.asExpo;
const at = (day: number, hour = 9) => new Date(2026, 11, day, hour);
async function seed() {
  const stool = await insertStool(db(), { passed: true, bristolType: 1, loggedAt: at(31), symptoms: { ...NO_SYMPTOMS, blood: true, pain: true } });
  await insertStool(db(), { passed: true, bristolType: 7, loggedAt: at(30), symptoms: NO_SYMPTOMS });
  await insertStool(db(), { passed: true, bristolType: 4, loggedAt: at(30), symptoms: NO_SYMPTOMS });
  const tried = await insertStool(db(), { passed: false, loggedAt: at(29), symptoms: NO_SYMPTOMS });
  const meal = await insertMeal(db(), { mealType: 'lunch', tags: ['spicy', 'large_meal'], description: 'anraith', loggedAt: at(31) }, { saveAsFavourite: true });
  await insertMeal(db(), { mealType: 'dinner', tags: ['none_of_these'], description: 'iasc', loggedAt: at(31, 10) });
  const reflux = await insertReflux(db(), { severity: 3, tags: ['chest_pain', 'vomiting', 'lying_down'], loggedAt: at(31) });
  const none = await insertReflux(db(), { severity: 0, tags: [], loggedAt: at(30) });
  const { id: checkIn } = await saveCheckIn(db(), { mood: 2, stress: 4, sleepHours: 7.5, movement: 'none', loggedAt: at(31) });
  await insertWater(db(), 250, at(31));
  await insertWater(db(), 250, at(30));
  return { stool, tried, meal, reflux, none, checkIn };
}

beforeEach(() => {
  jest.useFakeTimers({ now: at(31, 12), doNotFake: ['setImmediate', 'queueMicrotask', 'nextTick'] });
  mockState.db = createTestDb();
  mockPhone = 'ga';
});
afterEach(() => {
  jest.useRealTimers();
});

describe('The check itself', () => {
  it('TC-FR30-06 knows English words, and lets Irish through', () => {
    expect(['today', 'heartburn', 'choose', 'water'].every((word) => onlyEnglish.has(word))).toBe(true);
    expect(['inniu', 'daigh', 'uisce'].some((word) => onlyEnglish.has(word))).toBe(false);
  });
});

describe('Every screen in Irish', () => {
  it.each<[string, ComponentType]>([
    ['Today', TodayScreen],
    ['History', HistoryScreen],
    ['Insights', InsightsScreen],
    ['Medicines', MedicinesScreen],
    ['Settings', SettingsScreen],
    ['Log stool', LogStoolScreen],
    ['Log meal', LogMealScreen],
    ['Log heartburn', LogRefluxScreen],
    ['Check-in', CheckInScreen],
    ['Intro', IntroScreen],
    ['Not found', NotFoundScreen],
  ])('TC-FR30-06 %s: no English, first with nothing logged, then with a full day', async (_name, Screen) => {
    await open(Screen);
    expectIrish();
    await screen.unmount();
    await seed();
    await open(Screen);
    expectIrish();
  });

  it('TC-FR30-06 Today: the water sheet, the goal picker and the delete question', async () => {
    await seed();
    await open(TodayScreen);
    await press('button', starts("Uisce an lae inniu"));
    expect(expectIrish()).toContain(ga.water.removeAll);
    await press('button', ga.water.changeGoal);
    expect(expectIrish()).toContain(ga.safety.waterGoal);
    await press('button', ga.common.cancel);
    await press('button', /Daigh chroí 3/); // the entry in the list
    await press('button', starts(ga.common.delete));
    expect(expectIrish()).toContain(ga.entry.deleteTitle);
  });

  it('TC-FR30-06 History: the month, a past day and what to add to it', async () => {
    await seed();
    await open(HistoryScreen);
    await press('button', /^Dé Céadaoin 30 Nollaig/);
    expect(expectIrish()).toContain('Inné');
    await press('button', starts(ga.history.add));
    expect(expectIrish()).toContain(ga.history.addToYesterday);
    await press('button', ga.common.cancel);
    await press('radio', ga.common.month);
    expect(expectIrish()).toContain('Nollaig');
  });

  it('TC-FR30-06 Insights: the month', async () => {
    await seed();
    await open(InsightsScreen);
    expect(expectIrish().some((text) => text.includes('stól iata'))).toBe(true);
    await press('radio', ga.common.month);
    expect(expectIrish().some((text) => text.startsWith('Cairt, Nollaig'))).toBe(true);
  });

  it('TC-FR30-06 the meals behind a pattern', async () => {
    await seed();
    await open(PatternMealsScreen, { tag: 'spicy' });
    expect(expectIrish()).toContain('1 bhéile le 90 lá anuas');
  });

  it('TC-FR30-06 Log stool: every type, and a time still to choose', async () => {
    await open(LogStoolScreen, { day: '2026-12-30' });
    for (const type of [1, 2, 3, 4, 5, 6, 7]) {
      await press('radio', starts(`Cineál ${type}`));
      expectIrish();
    }
  });

  it('TC-FR30-06 Log meal: favourites, a new meal, and editing one', async () => {
    const { meal } = await seed();
    await open(LogMealScreen);
    expect(expectIrish()).toContain(ga.logMeal.favourites);
    await press('button', starts('Bain anraith'));
    expect(expectIrish()).toContain(ga.logMeal.removeTitle);
    await screen.unmount();
    await open(LogMealScreen, { editId: meal });
    expect(expectIrish()).toContain(ga.mealTags.lying_down_3h);
  });

  it('TC-FR30-06 Log heartburn and the check-in: a past day and an edit', async () => {
    const { reflux, checkIn } = await seed();
    for (const [Screen, params] of [
      [LogRefluxScreen, { day: '2026-12-30' }],
      [LogRefluxScreen, { editId: reflux }],
      [CheckInScreen, { day: '2026-12-30' }],
      [CheckInScreen, { editId: checkIn }],
    ] as [ComponentType, Params][]) {
      await open(Screen, params);
      expectIrish();
      await screen.unmount();
    }
  });

  it('TC-FR30-06 Saved: for every kind of log', async () => {
    const ids = await seed();
    for (const params of [
      { id: ids.stool, redFlag: '1' },
      { id: ids.tried },
      { id: ids.meal, kind: 'meal' },
      { id: ids.reflux, kind: 'reflux', redFlag: 'both' },
      { id: ids.none, kind: 'reflux' },
      { id: ids.checkIn, kind: 'checkin' },
    ] as Params[]) {
      await open(SavedScreen, params);
      expectIrish();
      await screen.unmount();
    }
  });
});

describe('The language changes in the middle of a log', () => {
  /** The user changes the phone's language, then comes back to Loobly. */
  async function phoneChangesTo(language: 'en' | 'ga') {
    mockPhone = language;
    const heard = jest.mocked(AppState.addEventListener).mock.calls.map(([, listener]) => listener as unknown as (state: AppStateStatus) => void);
    await act(async () => heard.forEach((listener) => listener('active')));
    for (let i = 0; i < 5; i++) await act(async () => {}); // time for a wrong reload to happen
  }
  beforeEach(() => void jest.mocked(AppState.addEventListener).mockClear());

  it('TC-FR30-02 a new stool keeps its type and its ticks', async () => {
    mockPhone = 'en';
    await open(LogStoolScreen);
    await press('radio', /^Type 4/);
    await press('checkbox', en.symptoms.pain);
    await phoneChangesTo('ga');
    expect(screen.getByRole('radio', { name: /^Cineál 4/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: ga.symptoms.pain })).toBeChecked();
    expectIrish();
  });

  it('TC-FR30-02 a stool being edited keeps its changes', async () => {
    const { stool } = await seed();
    mockPhone = 'en';
    await open(LogStoolScreen, { editId: stool });
    await press('radio', /^Type 4/);
    await press('checkbox', en.symptoms.mucus);
    await phoneChangesTo('ga');
    expect(screen.getByRole('radio', { name: /^Cineál 4/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: ga.symptoms.mucus })).toBeChecked();
  });

  it('TC-FR30-02 a meal being edited keeps its changes and what was typed', async () => {
    const { meal } = await seed();
    mockPhone = 'en';
    await open(LogMealScreen, { editId: meal });
    await press('checkbox', en.mealTags.dairy);
    await fireEvent.changeText(screen.getByPlaceholderText(en.logMeal.describe), 'anraith te');
    await phoneChangesTo('ga');
    expect(screen.getByRole('checkbox', { name: ga.mealTags.dairy })).toBeChecked();
    expect(screen.getByPlaceholderText(ga.logMeal.describe).props.value).toBe('anraith te');
  });

  it('TC-FR30-02 heartburn being edited keeps its changes', async () => {
    const { reflux } = await seed();
    mockPhone = 'en';
    await open(LogRefluxScreen, { editId: reflux });
    await press('checkbox', en.refluxTags.nausea);
    await phoneChangesTo('ga');
    expect(screen.getByRole('checkbox', { name: ga.refluxTags.nausea })).toBeChecked();
  });

  it('TC-FR30-02 a check-in being edited keeps its changes', async () => {
    const { checkIn } = await seed();
    mockPhone = 'en';
    await open(CheckInScreen, { editId: checkIn });
    await press('radio', en.moods.mood5);
    await phoneChangesTo('ga');
    expect(screen.getByRole('radio', { name: ga.moods.mood5 })).toBeChecked();
  });

  it('TC-FR30-09 an error already on the screen changes language too', async () => {
    mockPhone = 'en';
    await open(TodayScreen);
    db().runAsync = () => Promise.reject(new Error('disk full'));
    await press('button', starts(en.water.add));
    expect(screen.getByText(en.water.addFailed)).toBeTruthy();
    await phoneChangesTo('ga');
    expect(screen.getByText(ga.water.addFailed)).toBeTruthy();
    expect(screen.queryByText(en.water.addFailed)).toBeNull();
  });
});

describe('Longer Irish words', () => {
  // In real Nunito at the normal font size: "hiontach" is 57.1 dp wide, "Bricfeasta" 67.1.
  it.each([[320, 1], [360, 1], [360, 1.3], [360, 2], [412, 1], [412, 2]])('TC-FR30-08 %s dp wide, font size %s: each picture has room for its name', async (width, fontScale) => {
    const window = Dimensions.get('window');
    Dimensions.set({ window: { ...window, width, fontScale } });
    try {
      await open(CheckInScreen);
      const face = screen.getByRole('radio', { name: ga.moods.mood5 });
      expect(StyleSheet.flatten(face.props.style).width).toBeGreaterThanOrEqual(57.1 * fontScale);
      await screen.unmount();
      await open(LogMealScreen);
      const meal = screen.getByRole('radio', { name: starts(ga.mealTypes.breakfast) });
      expect(StyleSheet.flatten(meal.props.style).width).toBeGreaterThanOrEqual(67.1 * fontScale);
    } finally {
      await act(async () => Dimensions.set({ window }));
    }
  });
});

describe("History's title in Irish", () => {
  // "Deireadh Fómhair" is 8.69 font sizes wide in real Nunito 900.
  it.each([[360, 1, 31], [360, 1.3, 20], [412, 1, 38], [412, 1.3, 27]])('TC-FR30-10 %s dp wide, font size %s: the longest month fits on one line, at size %s', async (width, fontScale, size) => {
    const window = Dimensions.get('window');
    Dimensions.set({ window: { ...window, width, fontScale } });
    try {
      await open(HistoryScreen);
      const { fontSize } = StyleSheet.flatten(screen.getByRole('header', { name: 'Nollaig' }).props.style);
      expect(fontSize).toBe(size);
      expect(8.69 * fontSize * fontScale).toBeLessThanOrEqual(width - 2 * 24);
    } finally {
      await act(async () => Dimensions.set({ window }));
    }
  });
});

describe('The safety cards in Irish', () => {
  const t = makeT('ga');
  const spoken = (note: 'blood' | 'refluxGp' | 'chestPain') => `${t(`safety.${note}.title`)}. ${t(`safety.${note}.message`)}`;

  it('TC-FR30-07 blood on Log stool', async () => {
    await open(LogStoolScreen);
    await press('radio', /^Cineál 4/);
    await press('checkbox', ga.symptoms.blood);
    expect(screen.getByLabelText(spoken('blood'))).toBeTruthy();
  });

  it('TC-FR30-07 chest pain and vomiting on Log heartburn, and both on Saved', async () => {
    await open(LogRefluxScreen);
    await press('checkbox', ga.refluxTags.chest_pain);
    expect(screen.getByLabelText(spoken('chestPain'))).toBeTruthy();
    await press('checkbox', ga.refluxTags.vomiting);
    expect(screen.getByLabelText(spoken('refluxGp'))).toBeTruthy();
    await screen.unmount();
    const { reflux } = await seed();
    await open(SavedScreen, { id: reflux, kind: 'reflux', redFlag: 'both' });
    expect(screen.getByLabelText(spoken('chestPain'))).toBeTruthy();
    expect(screen.getByLabelText(spoken('refluxGp'))).toBeTruthy();
  });
});
