// =============================================================================
// Integration test: Log meal -> database -> Saved -> Undo, edit, and Today
// -----------------------------------------------------------------------------
// The real screens, the real db/ functions and real SQL on an in-memory
// SQLite. Only navigation and the database hook are faked.
// =============================================================================
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';

import TodayScreen from '@/app/(tabs)/index';
import LogMealScreen from '@/app/log-meal';
import SavedScreen from '@/app/saved';
import { insertMeal } from '@/db/db';
import { createTestDb, type TestDb } from '@/tests/helpers/nodeSqliteDb';

// ---- Fakes for the edges ----------------------------------------------------
type MockGuard = { on: boolean; disabled: boolean; callback: ((e: { repeat: () => void }) => void) | null };
const mockState: {
  db: TestDb | null;
  params: Record<string, string>;
  guard: MockGuard;
  left: boolean;
  redirectedTo: string | null;
} = { db: null, params: {}, guard: { on: false, disabled: false, callback: null }, left: false, redirectedTo: null };

function mockLeave() {
  const g = mockState.guard;
  if (g.on && !g.disabled && g.callback) {
    g.callback({
      repeat: () => {
        g.disabled = true;
        mockState.left = true;
      },
    });
    return;
  }
  mockState.left = true;
}

jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockState.db!.asExpo }));
jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react') as typeof import('react');
  return {
    router: { push: jest.fn(), back: jest.fn(() => mockLeave()), replace: jest.fn(() => mockLeave()) },
    useLocalSearchParams: () => mockState.params,
    useFocusEffect: (effect: () => void) => React.useEffect(effect, [effect]),
    usePreventRemove: (on: boolean, callback: MockGuard['callback']) => {
      const g = mockState.guard;
      if (on !== g.on) g.disabled = false;
      g.on = on;
      g.callback = callback;
      return () => {
        g.disabled = true;
      };
    },
    Redirect: ({ href }: { href: string }) => {
      mockState.redirectedTo = href;
      return null;
    },
  };
});
jest.mock('@/db/key', () => ({ DB_KEY_PATTERN: /^[0-9a-f]{64}$/, getOrCreateDbKey: jest.fn() }));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success' },
}));
let mockUuid = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `meal-${++mockUuid}` }));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { router } = require('expo-router') as { router: Record<'replace' | 'back' | 'push', jest.Mock> };

// ---- Helpers -----------------------------------------------------------------
type MealRowRaw = { id: string; meal_type: string; description: string | null; logged_at: string; deleted_at: string | null };
const meals = () => mockState.db!.raw.prepare('SELECT * FROM meal_log ORDER BY id').all() as MealRowRaw[];
const tagsOf = (id: string) =>
  (mockState.db!.raw.prepare('SELECT tag FROM meal_tag WHERE meal_id = ? ORDER BY tag').all(id) as { tag: string }[]).map(
    (r) => r.tag,
  );
const SAVE = { name: /^Save meal/ };

/**
 * Makes reads whose SQL contains `match` fail (or never finish, with 'hang').
 * Returns a function that puts the real read back.
 */
function breakReads(method: 'getFirstAsync' | 'getAllAsync', match: string, how: 'fail' | 'hang' = 'fail') {
  const db = mockState.db!.asExpo as unknown as Record<string, (sql: string, ...rest: unknown[]) => Promise<unknown>>;
  const real = db[method].bind(db);
  db[method] = (sql, ...rest) => {
    if (!sql.includes(match)) return real(sql, ...rest);
    return how === 'hang' ? new Promise(() => {}) : Promise.reject(new Error('disk I/O error'));
  };
  return () => {
    db[method] = real;
  };
}

/** A fixed time today at local noon (+ minutes), so no test runs across midnight. */
function todayAtNoon(plusMinutes = 0): { iso: string; offset: number } {
  const d = new Date();
  d.setHours(12, plusMinutes, 0, 0);
  return { iso: d.toISOString(), offset: -d.getTimezoneOffset() || 0 };
}

/** Fires a layout event at y on the group that holds this heading (Jest has no real layout). */
async function layoutAt(heading: string, y: number) {
  let node: ReturnType<typeof screen.getByText> | null = screen.getByText(heading);
  while (node && !node.props.onLayout) node = node.parent;
  if (!node) throw new Error(`No onLayout above "${heading}"`);
  await fireEvent(node, 'layout', { nativeEvent: { layout: { x: 0, y, width: 400, height: 100 } } });
}

/** The form under the coloured top: the onLayout box around the sections. */
function formBelowTheTop() {
  let node: ReturnType<typeof screen.getByText> | null = screen.getByText('What was in it?');
  for (let boxes = 0; node; node = node.parent) if (node.props.onLayout && ++boxes === 2) return node;
  throw new Error('No form found.');
}

async function openLogMeal(params: Record<string, string> = {}) {
  mockState.params = params;
  await render(<LogMealScreen />);
}

/** Logs Lunch with Spicy, Dairy and "chicken curry", and returns the id sent to Saved. */
async function logLunch(): Promise<string> {
  await openLogMeal();
  await fireEvent.press(screen.getByRole('radio', { name: 'Lunch' }));
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Spicy' }));
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Dairy' }));
  await fireEvent.changeText(screen.getByLabelText('Describe it (optional)'), 'chicken curry');
  await fireEvent.press(screen.getByRole('button', SAVE));
  await waitFor(() => expect(router.replace).toHaveBeenCalled());
  const call = router.replace.mock.calls[0][0] as { pathname: string; params: { id: string; kind: string } };
  expect(call.pathname).toBe('/saved');
  expect(call.params.kind).toBe('meal');
  return call.params.id;
}

beforeEach(() => {
  mockState.db = createTestDb();
  mockState.guard = { on: false, disabled: false, callback: null };
  mockState.left = false;
  mockState.redirectedTo = null;
  jest.clearAllMocks();
});
afterEach(() => mockState.db!.raw.close());

// ---- Tests -------------------------------------------------------------------
describe('Log meal -> database -> Saved', () => {
  it('TC-FR02-01 SAVE MEAL stays off until a meal type is picked', async () => {
    await openLogMeal();
    expect(screen.getByRole('button', SAVE)).toBeDisabled();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Spicy' }));
    expect(screen.getByRole('button', SAVE)).toBeDisabled();
    await fireEvent.press(screen.getByRole('radio', { name: 'Snack' }));
    expect(screen.getByRole('button', SAVE)).toBeEnabled();
  });

  it('TC-FR02-01 a tag alone can\'t be saved: SAVE MEAL stays off, and TalkBack says why, until a meal type is picked', async () => {
    await openLogMeal();
    expect(screen.getByLabelText('Which meal was it?')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save meal, pick a meal type first' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Spicy' }));
    expect(screen.getByRole('button', { name: 'Save meal, pick a meal type first' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('radio', { name: 'Dinner' }));
    expect(screen.getByRole('button', SAVE)).toBeEnabled();
  });

  it('TC-FR02-11 "Dinner" alone, or with only a description or "Large meal", can\'t be saved; a food tag or None of these can', async () => {
    await openLogMeal();
    await fireEvent.press(screen.getByRole('radio', { name: 'Dinner' }));
    expect(screen.getByRole('button', { name: 'Save meal, tick what was in it first' })).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Describe it (optional)'), 'pasta');
    expect(screen.getByRole('button', SAVE)).toBeDisabled(); // a description isn't the contents
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Large meal' }));
    expect(screen.getByRole('button', SAVE)).toBeDisabled(); // nor is "Large meal"
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Gluten' }));
    expect(screen.getByRole('button', SAVE)).toBeEnabled();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'None of these' })); // clears Gluten
    expect(screen.getByRole('checkbox', { name: 'Gluten' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Large meal' })).toBeChecked();
    expect(screen.getByRole('button', SAVE)).toBeEnabled();
    await fireEvent.press(screen.getByRole('button', SAVE));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    expect(tagsOf(meals()[0].id).sort()).toEqual(['large_meal', 'none_of_these']);
  });

  it('TC-FR02-11 tapping the greyed SAVE MEAL saves nothing and scrolls to what is missing: the meal types, then the food tags', async () => {
    await openLogMeal();
    // Where each group sits (Jest has no real layout, so tell the screen).
    await layoutAt('What was in it?', 300);
    await fireEvent(formBelowTheTop(), 'layout', { nativeEvent: { layout: { x: 0, y: 350, width: 400, height: 900 } } });
    const { ScrollView } = jest.requireActual<typeof import('react-native')>('react-native');
    const scrollTo = jest.spyOn(ScrollView.prototype as unknown as { scrollTo: (o: object) => void }, 'scrollTo').mockImplementation(() => {});
    try {
      await fireEvent.press(screen.getByRole('button', { name: 'Save meal, pick a meal type first' }));
      expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: true }); // the meals are at the top
      await fireEvent.press(screen.getByRole('radio', { name: 'Dinner' }));
      await fireEvent.press(screen.getByRole('button', SAVE));
      expect(scrollTo).toHaveBeenLastCalledWith({ y: 650, animated: true }); // 350 + 300
      expect(meals()).toHaveLength(0);
      expect(router.replace).not.toHaveBeenCalled();
    } finally {
      scrollTo.mockRestore();
    }
  });

  it('TC-FR02-11 with Reduce Motion, the greyed SAVE MEAL jumps to what is missing (no glide)', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const R = require('react-native-reanimated') as { useReducedMotion: jest.Mock };
    R.useReducedMotion.mockReturnValue(true);
    const { ScrollView } = jest.requireActual<typeof import('react-native')>('react-native');
    const scrollTo = jest.spyOn(ScrollView.prototype as unknown as { scrollTo: (o: object) => void }, 'scrollTo').mockImplementation(() => {});
    try {
      await openLogMeal();
      await fireEvent.press(screen.getByRole('button', { name: 'Save meal, pick a meal type first' }));
      expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ animated: false }));
      await fireEvent.press(screen.getByRole('radio', { name: 'Dinner' }));
      await fireEvent.press(screen.getByRole('button', SAVE));
      expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ animated: false }));
    } finally {
      scrollTo.mockRestore();
      R.useReducedMotion.mockReturnValue(false);
    }
  });

  it('TC-FR02-01 meal type is pick-one: choosing Dinner unpicks Lunch', async () => {
    await openLogMeal();
    await fireEvent.press(screen.getByRole('radio', { name: 'Lunch' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Dinner' }));
    expect(screen.getByRole('radio', { name: 'Lunch' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Dinner' })).toBeChecked();
  });

  it('TC-FR02-01 Lunch + Spicy + Dairy + description -> one meal with its tags, Saved opens', async () => {
    await openLogMeal();
    await fireEvent.press(screen.getByRole('radio', { name: 'Lunch' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Spicy' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Dairy' }));
    await fireEvent.changeText(screen.getByLabelText('Describe it (optional)'), '  chicken curry ');
    await fireEvent.press(screen.getByRole('button', SAVE));

    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    expect(meals()).toHaveLength(1);
    expect(meals()[0]).toMatchObject({ meal_type: 'lunch', description: 'chicken curry', deleted_at: null });
    expect(tagsOf(meals()[0].id)).toEqual(['dairy', 'spicy']);
  });

  it('TC-FR02-03 "Lay down within 3 hours after" is saved with the meal, under its own heading', async () => {
    await openLogMeal();
    await fireEvent.press(screen.getByRole('radio', { name: 'Dinner' }));
    expect(screen.getByText('What was in it?')).toBeTruthy();
    expect(screen.getByText('Anything else about this meal?')).toBeTruthy();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Lay down within 3 hours after' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'None of these' })); // the contents (#56)
    await fireEvent.press(screen.getByRole('button', SAVE));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    expect(tagsOf(meals()[0].id)).toEqual(expect.arrayContaining(['lying_down_3h', 'none_of_these']));
  });

  it('a double tap on SAVE MEAL saves one meal', async () => {
    await openLogMeal();
    await fireEvent.press(screen.getByRole('radio', { name: 'Lunch' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Spicy' })); // what was in it (#56)
    // Like the stool test: act() finishes each tap before the next, so this is
    // "tap, tap". The same-instant case is the savingRef guard in log-meal.tsx.
    await fireEvent.press(screen.getByRole('button', SAVE));
    expect(screen.getByRole('button', SAVE)).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', SAVE));
    await waitFor(() => expect(router.replace).toHaveBeenCalledTimes(1));
    expect(meals()).toHaveLength(1);
  });

  it('a failed save keeps the form and saves nothing (meal and tags are all or nothing)', async () => {
    const db = mockState.db!;
    const realRun = db.asExpo.runAsync.bind(db.asExpo);
    // Fail on the first TAG insert, after the meal row went in.
    (db.asExpo as unknown as { runAsync: typeof realRun }).runAsync = (async (sql: string, ...rest: unknown[]) => {
      if (sql.includes('INSERT INTO meal_tag')) throw new Error('disk full');
      return (realRun as (...a: unknown[]) => Promise<unknown>)(sql, ...rest);
    }) as typeof realRun;
    await openLogMeal();
    await fireEvent.press(screen.getByRole('radio', { name: 'Lunch' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Spicy' }));
    await fireEvent.press(screen.getByRole('button', SAVE));
    expect(await screen.findByText("Couldn't save. Please try again.")).toBeTruthy();
    expect(meals()).toHaveLength(0); // the meal row was rolled back too
    expect(screen.getByRole('radio', { name: 'Lunch' })).toBeChecked();
    expect(mockState.left).toBe(false);
  });

  it('TC-EN03-04 leaving with choices asks "Discard this log?"; an untouched form just closes', async () => {
    await openLogMeal();
    await fireEvent.press(screen.getByRole('button', { name: 'Close without saving' }));
    expect(mockState.left).toBe(true);

    mockState.left = false;
    await openLogMeal();
    await fireEvent.changeText(screen.getByLabelText('Describe it (optional)'), 'toast');
    await fireEvent.press(screen.getByRole('button', { name: 'Close without saving' }));
    expect(mockState.left).toBe(false);
    expect(screen.queryByTestId('confirm-dialog')).not.toBeNull();
  });
});

describe('Saved and Undo for a meal', () => {
  it('TC-FR02-04 TC-FR14-01 Saved names the meal, with Gus cheering (confetti, one buzz) and no GP card', async () => {
    const id = await logLunch();
    mockState.params = { id, kind: 'meal' };
    jest.mocked(Haptics.notificationAsync).mockClear();
    await render(<SavedScreen />);
    expect(await screen.findByText('Lunch saved.')).toBeTruthy();
    expect(screen.getByText('Logging meals helps Gus spot which foods go with how your gut feels.')).toBeTruthy();
    expect(screen.getByLabelText('Gus the bean, cheering')).toBeTruthy();
    expect(screen.queryByTestId('gp-card')).toBeNull();
    // TC-FR14-01: the cheer plays here too, with confetti and one buzz.
    expect(screen.getAllByTestId('confetti-piece', { includeHiddenElements: true })).toHaveLength(10);
    expect(jest.mocked(Haptics.notificationAsync).mock.calls).toEqual([['success']]);
  });

  it('TC-FR14-01 Undo works straight away, while Gus is still cheering', async () => {
    const id = await logLunch();
    mockState.params = { id, kind: 'meal' };
    await render(<SavedScreen />);
    expect(await screen.findByLabelText('Gus the bean, cheering')).toBeTruthy();
    // No timers advanced: the cheer is still mid-way.
    await fireEvent.press(screen.getByRole('button', { name: /Undo/ }));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    expect(meals()[0].deleted_at).not.toBeNull();
  });

  it('TC-FR06-01 Undo soft-deletes the meal (row and tags kept) and reopens Log meal pre-filled', async () => {
    const id = await logLunch();
    router.replace.mockClear();
    mockState.left = false;
    mockState.params = { id, kind: 'meal' };
    await render(<SavedScreen />);
    await screen.findByText('Lunch saved.');
    await fireEvent.press(screen.getByRole('button', { name: 'Logged by mistake? Undo' }));
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/log-meal', params: { undoneId: id } });
    expect(meals()[0].deleted_at).not.toBeNull();
    expect(tagsOf(id)).toEqual(['dairy', 'spicy']);

    await openLogMeal({ undoneId: id });
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Lunch' })).toBeChecked());
    expect(screen.getByRole('checkbox', { name: 'Spicy' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Dairy' })).toBeChecked();
    expect(screen.getByLabelText('Describe it (optional)').props.value).toBe('chicken curry');
  });

  it('TC-FR06-01 if Undo pre-fill fails to read, it says so and Try again brings the choices back', async () => {
    const id = await logLunch();
    mockState.db!.raw.prepare('UPDATE meal_log SET deleted_at = ? WHERE id = ?').run(new Date().toISOString(), id);
    const restore = breakReads('getFirstAsync', 'FROM meal_log');
    await openLogMeal({ undoneId: id });
    expect(await screen.findByText("Couldn't bring back your last choices.")).toBeTruthy();
    restore();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Lunch' })).toBeChecked());
    expect(screen.getByRole('checkbox', { name: 'Spicy' })).toBeChecked();
    expect(screen.queryByText("Couldn't bring back your last choices.")).toBeNull();
  });

  it('TC-FR06-01 once the user starts filling in, the failed pre-fill message goes away (their choices are kept)', async () => {
    const id = await logLunch();
    mockState.db!.raw.prepare('UPDATE meal_log SET deleted_at = ? WHERE id = ?').run(new Date().toISOString(), id);
    breakReads('getFirstAsync', 'FROM meal_log');
    await openLogMeal({ undoneId: id });
    expect(await screen.findByText("Couldn't bring back your last choices.")).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Snack' }));
    expect(screen.queryByText("Couldn't bring back your last choices.")).toBeNull();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    expect(screen.getByRole('radio', { name: 'Snack' })).toBeChecked();
  });

  it('TC-FR01-10 Saved for an unknown meal goes back to the tabs', async () => {
    mockState.params = { id: 'nope', kind: 'meal' };
    await render(<SavedScreen />);
    await waitFor(() => expect(mockState.redirectedTo).toBe('/'));
  });

  it('TC-FR01-10 Saved for an undone meal goes back to the tabs (no "Lunch saved.", no Undo)', async () => {
    const id = await logLunch();
    mockState.db!.raw.prepare('UPDATE meal_log SET deleted_at = ? WHERE id = ?').run(new Date().toISOString(), id);
    mockState.params = { id, kind: 'meal' };
    await render(<SavedScreen />);
    await waitFor(() => expect(mockState.redirectedTo).toBe('/'));
    expect(screen.queryByText('Lunch saved.')).toBeNull();
  });
});

describe('Edit a meal (Log meal in edit mode)', () => {
  it('TC-FR06-03 loads the meal, SAVE MEAL updates it in place (same time, tags replaced) and goes back', async () => {
    const id = await logLunch();
    const timeBefore = meals()[0].logged_at;
    jest.clearAllMocks();
    mockState.left = false;
    mockState.guard = { on: false, disabled: false, callback: null };

    await openLogMeal({ editId: id });
    expect(await screen.findByText('Change this meal')).toBeTruthy();
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Lunch' })).toBeChecked());
    expect(screen.getByLabelText('Describe it (optional)').props.value).toBe('chicken curry');
    await fireEvent.press(screen.getByRole('radio', { name: 'Dinner' }));
    await fireEvent.changeText(screen.getByLabelText('Describe it (optional)'), 'lamb curry');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Spicy' })); // off
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Mint' })); // on
    await fireEvent.press(screen.getByRole('button', SAVE));

    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect(router.replace).not.toHaveBeenCalled();
    expect(meals()).toHaveLength(1);
    expect(meals()[0]).toMatchObject({ meal_type: 'dinner', description: 'lamb curry', logged_at: timeBefore });
    expect(tagsOf(id)).toEqual(['dairy', 'mint']);
  });

  it('TC-FR06-03 an undone meal cannot be edited', async () => {
    const id = await logLunch();
    mockState.db!.raw.prepare('UPDATE meal_log SET deleted_at = ? WHERE id = ?').run(new Date().toISOString(), id);
    await openLogMeal({ editId: id });
    expect(await screen.findByText("This meal was deleted, so it can't be changed.")).toBeTruthy();
    expect(screen.queryByRole('radio', { name: 'Snack' })).toBeNull(); // no form to fill in
    expect(screen.getByRole('button', SAVE)).toBeDisabled();
  });

  it('TC-FR06-03 while the meal loads, no form is shown (nothing typed can be overwritten); X still works', async () => {
    const id = await logLunch();
    breakReads('getFirstAsync', 'FROM meal_log', 'hang');
    mockState.left = false;
    mockState.guard = { on: false, disabled: false, callback: null };
    await openLogMeal({ editId: id });
    expect(screen.getByText('Loading this meal…')).toBeTruthy();
    expect(screen.queryByRole('radio', { name: 'Lunch' })).toBeNull();
    expect(screen.queryByLabelText('Describe it (optional)')).toBeNull();
    expect(screen.getByRole('button', SAVE)).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Close without saving' }));
    expect(mockState.left).toBe(true);
  });

  it('TC-FR06-03 a failed read says so (not "deleted") and Try again loads the meal', async () => {
    const id = await logLunch();
    const restore = breakReads('getFirstAsync', 'FROM meal_log');
    await openLogMeal({ editId: id });
    expect(await screen.findByText("Couldn't load this meal.")).toBeTruthy();
    expect(screen.queryByText("This meal was deleted, so it can't be changed.")).toBeNull();
    restore();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Lunch' })).toBeChecked());
    expect(screen.queryByText("Couldn't load this meal.")).toBeNull();
  });
});

describe('Meals on Today', () => {
  it('TC-FR12-01 shows meals and stools together, newest first, and the Meals button opens the form', async () => {
    const raw = mockState.db!.raw;
    // Fixed times today (noon and 12:01 local), so the test can't fail just after midnight.
    const stool = todayAtNoon(0);
    const meal = todayAtNoon(1);
    raw.prepare(
      "INSERT INTO stool_log (id, logged_at, utc_offset_min, passed, bristol_type, created_at, updated_at) VALUES ('s', ?, ?, 1, 4, ?, ?)",
    ).run(stool.iso, stool.offset, stool.iso, stool.iso);
    raw.prepare(
      "INSERT INTO meal_log (id, logged_at, utc_offset_min, meal_type, created_at, updated_at) VALUES ('m', ?, ?, 'lunch', ?, ?)",
    ).run(meal.iso, meal.offset, meal.iso, meal.iso);
    raw.prepare("INSERT INTO meal_tag (meal_id, tag) VALUES ('m', 'spicy')").run();

    mockState.params = {};
    await render(<TodayScreen />);
    expect(await screen.findByText('You have two meals, some water and a mood check-in left today.')).toBeTruthy();
    const names = screen.getAllByText(/^(Lunch|Smooth and soft)$/).map((n) => n.props.children);
    expect(names).toEqual(['Lunch', 'Smooth and soft']); // the meal is newer
    expect(screen.getByText('Spicy')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: /^Log a meal,/ }));
    expect(router.push).toHaveBeenCalledWith('/log-meal');
  });

  it('TC-FR12-01 if meals fail to load, stools still show, with Try again for meals', async () => {
    const t = todayAtNoon(0);
    mockState.db!.raw.prepare(
      "INSERT INTO stool_log (id, logged_at, utc_offset_min, passed, bristol_type, blood, created_at, updated_at) VALUES ('s', ?, ?, 1, 4, 1, ?, ?)",
    ).run(t.iso, t.offset, t.iso, t.iso);
    const restore = breakReads('getAllAsync', 'FROM meal_log');
    mockState.params = {};
    await render(<TodayScreen />);
    expect(await screen.findByText("Couldn't load today's meals.")).toBeTruthy();
    expect(screen.queryByTestId('gp-card')).toBeNull(); // no GP card on Today
    // The meals can't be counted: it says so, not 0.
    expect(screen.getByLabelText('Log a meal, not loaded')).toBeTruthy();
    expect(screen.getByText('Smooth and soft')).toBeTruthy();
    expect(screen.queryByText("Couldn't load today's log.")).toBeNull();
    restore();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.queryByText("Couldn't load today's meals.")).toBeNull());
  });

  it('TC-FR06-03 / TC-FR06-04 Edit opens Log meal; Delete soft-deletes the meal', async () => {
    const id = await logLunch();
    jest.clearAllMocks();
    mockState.params = {};
    await render(<TodayScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: /^\d.*Lunch/ })); // the row
    await fireEvent.press(screen.getByRole('button', { name: /^Edit .*Lunch/ }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/log-meal', params: { editId: id } });

    await fireEvent.press(screen.getByRole('button', { name: /^Delete .*Lunch/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByText('Lunch')).toBeNull());
    expect(meals()[0].deleted_at).not.toBeNull();
  });
});

describe('Meal favourites (Stage 5b, FR-02 Scenario 2)', () => {
  /** Saves a favourite the way SAVE MEAL does with the toggle on. */
  async function addFavourite(name = 'Porridge & banana') {
    await insertMeal(
      mockState.db!.asExpo,
      { loggedAt: new Date(), mealType: 'breakfast', tags: ['dairy', 'fruit'], description: name },
      { saveAsFavourite: true },
    );
  }
  const FAV = { name: 'Log Porridge & banana again, as Breakfast, with Dairy, Fruit' };

  it('TC-FR02-13 an old favourite with no food tag: LOG IT fills the form (nothing saved) and scrolls to the tags', async () => {
    // Saved before #56: only "Large meal", so what was in it is unknown.
    await insertMeal(
      mockState.db!.asExpo,
      { loggedAt: new Date(), mealType: 'breakfast', tags: ['large_meal'], description: 'Toast' },
      { saveAsFavourite: true },
    );
    await openLogMeal();
    const before = meals().length;
    const { ScrollView } = jest.requireActual<typeof import('react-native')>('react-native');
    const scrollTo = jest.spyOn(ScrollView.prototype as unknown as { scrollTo: () => void }, 'scrollTo').mockImplementation(() => {});
    const raf = jest.spyOn(global, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(0);
      return 0;
    });
    try {
      await fireEvent.press(
        screen.getAllByRole('button', { name: 'Fill in Toast, as Breakfast, then tick what was in it' })[0],
      );
      expect(meals()).toHaveLength(before); // nothing saved
      expect(router.replace).not.toHaveBeenCalled();
      expect(screen.getByRole('radio', { name: 'Breakfast' })).toBeChecked();
      expect(screen.getByRole('checkbox', { name: 'Large meal' })).toBeChecked();
      expect(screen.getByLabelText('Describe it (optional)').props.value).toBe('Toast');
      expect(scrollTo).toHaveBeenCalled();
      // Tick what was in it, and it saves as normal.
      await fireEvent.press(screen.getByRole('checkbox', { name: 'Gluten' }));
      await fireEvent.press(screen.getByRole('button', SAVE));
      await waitFor(() => expect(router.replace).toHaveBeenCalled());
      expect(meals()).toHaveLength(before + 1);
    } finally {
      scrollTo.mockRestore();
      raf.mockRestore();
    }
  });

  it('TC-FR02-06 no past meals yet: no lists and no "Log a new meal" heading; the toggle appears once there is a description', async () => {
    await openLogMeal();
    expect(screen.queryByText('Your favourites')).toBeNull();
    expect(screen.queryByText('Recent meals')).toBeNull();
    expect(screen.queryByText('Log a new meal')).toBeNull();
    expect(screen.getByText('Add a description to save this meal as a favourite.')).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: 'Save as a favourite too' })).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Describe it (optional)'), 'Porridge & banana');
    expect(screen.getByRole('checkbox', { name: 'Save as a favourite too' })).toBeTruthy();
  });

  it('TC-FR02-06 SAVE MEAL with "Save as a favourite too" saves both; next time it is listed at the top', async () => {
    await openLogMeal();
    await fireEvent.press(screen.getByRole('radio', { name: 'Breakfast' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Dairy' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Fruit' }));
    await fireEvent.changeText(screen.getByLabelText('Describe it (optional)'), 'Porridge & banana');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Save as a favourite too' }));
    await fireEvent.press(screen.getByRole('button', SAVE));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    expect(meals()).toHaveLength(1);

    await openLogMeal();
    expect(await screen.findByText('Your favourites')).toBeTruthy();
    expect(screen.getByText('Log a new meal')).toBeTruthy();
    expect(screen.getByRole('button', FAV)).toBeTruthy();
    expect(screen.queryByText('Recent meals')).toBeNull(); // already a favourite, so not listed twice
    expect(screen.getByText('Breakfast · Dairy, Fruit')).toBeTruthy();
  });

  it('TC-FR02-07 one tap logs the favourite as a new meal and opens Saved; Undo pre-fills it', async () => {
    await addFavourite();
    await openLogMeal();
    await fireEvent.press(await screen.findByRole('button', FAV));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const call = router.replace.mock.calls[0][0] as { pathname: string; params: { id: string; kind: string } };
    expect(call).toEqual({ pathname: '/saved', params: { id: expect.any(String), kind: 'meal' } });
    const logged = meals().find((m) => m.id === call.params.id)!;
    expect(logged).toMatchObject({ meal_type: 'breakfast', description: 'Porridge & banana', deleted_at: null });
    expect(tagsOf(logged.id)).toEqual(['dairy', 'fruit']);

    // Undo on Saved, then Log meal opens pre-filled with the favourite's values.
    router.replace.mockClear();
    mockState.left = false;
    mockState.guard = { on: false, disabled: false, callback: null };
    mockState.params = { id: logged.id, kind: 'meal' };
    await render(<SavedScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Logged by mistake? Undo' }));
    await openLogMeal({ undoneId: logged.id });
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Breakfast' })).toBeChecked());
    expect(screen.getByLabelText('Describe it (optional)').props.value).toBe('Porridge & banana');
  });

  it('TC-FR02-07 a double tap on a favourite logs it once', async () => {
    await addFavourite();
    const before = meals().length;
    await openLogMeal();
    const fav = await screen.findByRole('button', FAV);
    await fireEvent.press(fav);
    await fireEvent.press(fav);
    await waitFor(() => expect(router.replace).toHaveBeenCalledTimes(1));
    expect(meals()).toHaveLength(before + 1);
  });

  it('TC-FR02-06 Remove asks first: Keep it keeps it; Remove moves it back to Recent meals (past meals stay)', async () => {
    await addFavourite();
    await openLogMeal();
    await fireEvent.press(await screen.findByRole('button', { name: 'Remove Porridge & banana, Breakfast, from favourites' }));
    expect(screen.getByText('Remove this favourite?')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Keep it' }));
    expect(screen.getByRole('button', FAV)).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Remove Porridge & banana, Breakfast, from favourites' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(screen.queryByText('Your favourites')).toBeNull());
    // The meal you logged is still there, so it's offered under Recent meals.
    expect(screen.getByText('Recent meals')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save Porridge & banana, Breakfast, as a favourite' })).toBeTruthy();
    expect(meals()).toHaveLength(1); // the meal saved with the favourite is untouched
    expect(meals()[0].deleted_at).toBeNull();
  });

  it('TC-FR02-06 if the list fails to load, it says so with Try again, and the form still works', async () => {
    await addFavourite();
    const restore = breakReads('getAllAsync', 'FROM meal_favourite');
    await openLogMeal();
    expect(await screen.findByText("Couldn't load your past meals.")).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Snack' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Fruit' })); // what was in it (#56)
    expect(screen.getByRole('button', SAVE)).toBeEnabled();
    restore();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', FAV)).toBeTruthy();
  });

  it('TC-FR02-06 editing a meal shows no favourites and no favourite toggle', async () => {
    await addFavourite();
    const id = meals()[0].id;
    await openLogMeal({ editId: id });
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Breakfast' })).toBeChecked());
    expect(screen.queryByText('Your favourites')).toBeNull();
    expect(screen.queryByText('Recent meals')).toBeNull();
    expect(screen.queryByRole('checkbox', { name: 'Save as a favourite too' })).toBeNull();
  });

  it('TC-FR02-09 a past meal (never a favourite) shows under Recent meals; LOG IT logs it again and opens Saved', async () => {
    const id = await logLunch(); // Lunch, Spicy + Dairy, "chicken curry"
    router.replace.mockClear();
    mockState.left = false;
    mockState.guard = { on: false, disabled: false, callback: null };
    await openLogMeal();
    expect(await screen.findByText('Recent meals')).toBeTruthy();
    expect(screen.getByText('Lunch · Dairy, Spicy')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Log chicken curry again, as Lunch, with Dairy, Spicy' }));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const call = router.replace.mock.calls[0][0] as { pathname: string; params: { id: string } };
    expect(call.pathname).toBe('/saved');
    expect(call.params.id).not.toBe(id);
    const again = meals().find((m) => m.id === call.params.id)!;
    expect(again).toMatchObject({ meal_type: 'lunch', description: 'chicken curry' });
    expect(tagsOf(again.id)).toEqual(['dairy', 'spicy']);
  });

  it('TC-FR02-09 "Save as favourite" on a recent meal moves it up into Your favourites', async () => {
    await logLunch();
    await openLogMeal();
    await fireEvent.press(await screen.findByRole('button', { name: 'Save chicken curry, Lunch, as a favourite' }));
    expect(await screen.findByText('Your favourites')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remove chicken curry, Lunch, from favourites' })).toBeTruthy();
    expect(screen.queryByText('Recent meals')).toBeNull();
  });

  it('TC-FR02-09 a meal with no description is not offered again (nothing to call it)', async () => {
    await openLogMeal();
    await fireEvent.press(screen.getByRole('radio', { name: 'Snack' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Fruit' })); // a tag, but no description
    await fireEvent.press(screen.getByRole('button', SAVE));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    await openLogMeal();
    await waitFor(() => expect(screen.getByText('Add a description to save this meal as a favourite.')).toBeTruthy());
    expect(screen.queryByText('Recent meals')).toBeNull();
  });

  /** Makes writes whose SQL contains `match` fail. */
  function breakWrites(match: string) {
    const db = mockState.db!.asExpo as unknown as Record<string, (sql: string, ...rest: unknown[]) => Promise<unknown>>;
    const real = db.runAsync.bind(db);
    db.runAsync = (sql, ...rest) => (sql.includes(match) ? Promise.reject(new Error('disk full')) : real(sql, ...rest));
  }

  it('TC-FR02-07 a favourite removed meanwhile: LOG IT says so, saves nothing, and the list updates', async () => {
    await addFavourite();
    await openLogMeal();
    const logIt = await screen.findByRole('button', FAV);
    mockState.db!.raw.prepare('UPDATE meal_favourite SET deleted_at = ?').run(new Date().toISOString());
    await fireEvent.press(logIt);
    expect(await screen.findByText('That favourite was removed, so nothing was saved.')).toBeTruthy();
    expect(meals()).toHaveLength(1);
    expect(router.replace).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByText('Your favourites')).toBeNull());
  });

  it('TC-FR02-07 if LOG IT fails to save, it says so and the rows work again', async () => {
    await addFavourite();
    breakWrites('INSERT INTO meal_log');
    await openLogMeal();
    await fireEvent.press(await screen.findByRole('button', FAV));
    expect(await screen.findByText("Couldn't save. Please try again.")).toBeTruthy();
    expect(screen.getByRole('button', FAV)).toBeEnabled();
    expect(meals()).toHaveLength(1);
  });

  it('TC-FR02-09 "Save as favourite" on a meal deleted meanwhile says so and the list updates', async () => {
    const id = await logLunch();
    await openLogMeal();
    const link = await screen.findByRole('button', { name: 'Save chicken curry, Lunch, as a favourite' });
    mockState.db!.raw.prepare('UPDATE meal_log SET deleted_at = ? WHERE id = ?').run(new Date().toISOString(), id);
    await fireEvent.press(link);
    expect(await screen.findByText("That meal was deleted, so it can't be a favourite.")).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('Recent meals')).toBeNull());
    expect(screen.queryByText('Your favourites')).toBeNull();
  });

  it('TC-FR02-09 if "Save as favourite" fails, it says so and nothing is half-saved', async () => {
    await logLunch();
    // Fail only the TAG write, after the favourite row went in: the row must roll back too.
    breakWrites('INSERT INTO meal_favourite_tag');
    await openLogMeal();
    await fireEvent.press(await screen.findByRole('button', { name: 'Save chicken curry, Lunch, as a favourite' }));
    expect(await screen.findByText("Couldn't save that favourite. Please try again.")).toBeTruthy();
    const n = mockState.db!.raw.prepare('SELECT COUNT(*) AS n FROM meal_favourite').get() as { n: number };
    expect(n.n).toBe(0);
    expect(screen.getByText('Recent meals')).toBeTruthy();
  });

  it('TC-FR02-09 while "Save as favourite" runs, LOG IT, the links and SAVE MEAL are locked (one save at a time)', async () => {
    await logLunch();
    await openLogMeal();
    const link = await screen.findByRole('button', { name: 'Save chicken curry, Lunch, as a favourite' });
    await fireEvent.press(screen.getByRole('radio', { name: 'Snack' }));
    breakReads('getFirstAsync', 'm.deleted_at IS NULL', 'hang'); // the save never finishes
    // Not awaited: the press starts a save that (on purpose) never ends.
    void fireEvent.press(link);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Log chicken curry again, as Lunch, with Dairy, Spicy' })).toBeDisabled());
    expect(screen.getByRole('button', { name: 'Save chicken curry, Lunch, as a favourite' })).toBeDisabled();
    expect(screen.getByRole('button', SAVE)).toBeDisabled();
  });

  it('TC-FR02-06 after a change the lists stay on screen while they reload (nothing jumps)', async () => {
    await addFavourite();
    await openLogMeal();
    await fireEvent.press(await screen.findByRole('button', { name: 'Remove Porridge & banana, Breakfast, from favourites' }));
    breakReads('getAllAsync', 'FROM meal_favourite', 'hang'); // the reload never finishes
    await fireEvent.press(screen.getByRole('button', { name: 'Remove' }));
    // The soft delete is done (the reload is what hangs), and the old list still shows.
    await waitFor(() =>
      expect(mockState.db!.raw.prepare('SELECT deleted_at FROM meal_favourite').get()).toEqual({ deleted_at: expect.any(String) }),
    );
    expect(screen.getByText('Your favourites')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Lunch' })).toBeTruthy(); // and so does the form
  });
});
