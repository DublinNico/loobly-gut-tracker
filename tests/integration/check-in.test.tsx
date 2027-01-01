// =============================================================================
// Integration test: check-in -> database -> Saved -> Undo, edit, Today
// (Stage 7b, FR-04 #8)
// -----------------------------------------------------------------------------
// The real screens, the real db/ functions and real SQL on an in-memory
// SQLite. Only navigation and the database hook are faked (as in log-reflux).
// =============================================================================
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { Dimensions, StyleSheet } from 'react-native';

import TodayScreen from '@/app/(tabs)/index';
import CheckInScreen from '@/app/check-in';
import SavedScreen from '@/app/saved';
import { saveCheckIn, softDeleteCheckIn } from '@/db/db';
import type { NewCheckIn } from '@/lib/checkIn';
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
jest.mock('expo-crypto', () => ({ randomUUID: () => `checkin-${++mockUuid}` }));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { router } = require('expo-router') as { router: Record<'replace' | 'back' | 'push', jest.Mock> };

// ---- Helpers -----------------------------------------------------------------
type Row = { id: string; mood: number; stress: number | null; sleep_hours: number | null; movement: string | null; deleted_at: string | null };
const rows = () => mockState.db!.raw.prepare('SELECT * FROM check_in_log ORDER BY rowid').all() as Row[];
const DONE = { name: /^Done/ };
const radio = (name: string) => screen.getByRole('radio', { name });
const press = (role: 'button' | 'radio', name: string | RegExp) => fireEvent.press(screen.getByRole(role, { name }));

/** Makes one database method fail when its SQL contains `match`; returns the repair. */
function breakDb(method: 'runAsync' | 'getFirstAsync' | 'getAllAsync', match: string) {
  const db = mockState.db!.asExpo as unknown as Record<string, (sql: string, ...rest: unknown[]) => Promise<unknown>>;
  const real = db[method];
  db[method] = (sql, ...rest) => (sql.includes(match) ? Promise.reject(new Error('disk I/O error')) : real(sql, ...rest));
  return () => {
    db[method] = real;
  };
}

/** Puts today's check-in straight into the database. */
async function addToday(over: Partial<NewCheckIn> = {}) {
  const c: NewCheckIn = { loggedAt: new Date(), mood: 4, stress: 2, sleepHours: 7, movement: 'walk', ...over };
  return (await saveCheckIn(mockState.db!.asExpo, c)).id;
}

async function open(params: Record<string, string> = {}) {
  mockState.params = params;
  await render(<CheckInScreen />);
}

async function openSaved(id: string) {
  mockState.params = { id, kind: 'checkin' };
  await render(<SavedScreen />);
}

beforeEach(() => {
  // A fixed local midday, so a run near midnight can't fail (only the clock is
  // fake; timers stay real).
  jest.useFakeTimers({
    doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'hrtime', 'performance'],
  });
  jest.setSystemTime(new Date(2027, 5, 15, 12, 0));
  mockState.db = createTestDb();
  mockState.params = {};
  mockState.guard = { on: false, disabled: false, callback: null };
  mockState.left = false;
  mockState.redirectedTo = null;
  jest.clearAllMocks();
});
afterEach(() => {
  jest.useRealTimers();
  mockState.db!.raw.close();
});

// ---- Tests -------------------------------------------------------------------
describe('a new check-in', () => {
  it('TC-FR04-01 fill it in, DONE: one check-in is saved and Saved opens', async () => {
    await open();
    await screen.findByText('How are you feeling?');
    await press('radio', 'Good');
    await press('radio', '2 of 5, A little');
    expect(screen.getByText('A little')).toBeTruthy(); // the level in words
    expect([1, 2, 3, 4, 5].filter((n) => screen.queryByTestId(`stress-${n}-filled`))).toEqual([1, 2]);
    await press('button', 'More sleep');
    await press('button', 'More sleep');
    await press('radio', 'Workout');
    await fireEvent.press(screen.getByRole('button', DONE));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const [row] = rows();
    expect(row).toMatchObject({ mood: 4, stress: 2, sleep_hours: 7.5, movement: 'workout' });
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/saved', params: { id: row.id, kind: 'checkin' } });
    expect(rows()).toHaveLength(1);
  });

  it('TC-FR04-01 DONE is off until a mood is picked; the mood alone is enough', async () => {
    await open();
    await screen.findByText('How are you feeling?');
    await press('radio', '5 of 5, Very stressed');
    const done = screen.getByRole('button', { name: 'Done, pick how you feel first' });
    expect(done.props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(done);
    expect(rows()).toHaveLength(0);
    await press('radio', '5 of 5, Very stressed'); // tap again = not answered
    await press('radio', 'Awful');
    await fireEvent.press(screen.getByRole('button', DONE));
    await waitFor(() => expect(rows()).toHaveLength(1));
    expect(rows()[0]).toMatchObject({ mood: 1, stress: null, sleep_hours: null, movement: null });
  });

  it('TC-FR04-03 sleep starts at "–", stays at 0 on −, and Clear forgets it', async () => {
    await open();
    expect(await screen.findByText('–')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Clear sleep' })).toBeNull();
    for (let i = 0; i < 16; i++) await press('button', 'Less sleep'); // 7, then 14 steps to 0, then one more
    expect(screen.getByText('0 h')).toBeTruthy();
    await press('button', 'Clear sleep');
    expect(screen.getByText('–')).toBeTruthy();
  });

  it('TC-FR04-01 a double tap on DONE saves once', async () => {
    await open();
    await screen.findByText('How are you feeling?');
    await press('radio', 'Okay');
    // act() finishes each tap before the next (as in log-meal); the same-instant
    // case is the savingRef guard in check-in.tsx.
    await fireEvent.press(screen.getByRole('button', DONE));
    await fireEvent.press(screen.getByRole('button', DONE));
    await waitFor(() => expect(router.replace).toHaveBeenCalledTimes(1));
    expect(rows()).toHaveLength(1);
  });

  it('TC-FR04-08 a failed save says so, keeps the answers, and DONE works again', async () => {
    const repair = breakDb('runAsync', 'INSERT INTO check_in_log');
    await open();
    await screen.findByText('How are you feeling?');
    await press('radio', 'Good');
    await fireEvent.press(screen.getByRole('button', DONE));
    expect(await screen.findByText("Couldn't save. Please try again.")).toBeTruthy();
    expect(radio('Good').props.accessibilityState.checked).toBe(true);
    repair();
    await fireEvent.press(screen.getByRole('button', DONE));
    await waitFor(() => expect(rows()).toHaveLength(1));
  });
});

describe('checking in again', () => {
  it("TC-FR04-02 opens today's answers; DONE changes them and goes back, with no second check-in", async () => {
    const id = await addToday();
    await open();
    expect(await screen.findByText('Change your check-in')).toBeTruthy();
    expect(radio('Good').props.accessibilityState.checked).toBe(true);
    expect(screen.getByText('7 h')).toBeTruthy();
    await press('radio', 'Meh');
    await fireEvent.press(screen.getByRole('button', DONE));
    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect(mockState.left).toBe(true);
    expect(router.replace).not.toHaveBeenCalled();
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toMatchObject({ id, mood: 2, stress: 2, movement: 'walk' });
  });

  it('TC-FR04-08 if today\'s check-in can\'t be read, no form (it could overwrite it) until Try again works', async () => {
    await addToday();
    const repair = breakDb('getFirstAsync', 'FROM check_in_log');
    await open();
    expect(await screen.findByText("Couldn't load your check-in.")).toBeTruthy();
    expect(screen.queryByRole('radio', { name: 'Good' })).toBeNull();
    expect(screen.getByRole('button', DONE).props.accessibilityState.disabled).toBe(true);
    repair();
    await press('button', 'Try again');
    expect(await screen.findByText('Change your check-in')).toBeTruthy();
  });

  it('TC-FR04-08 reopened for another entry (Edit, then a fast tap on Mood): no form until its answers are read', async () => {
    const id = await addToday();
    await open({ editId: id });
    await screen.findByText('Change your check-in');
    // The next read waits, so we can look at the screen in between.
    const db = mockState.db!.asExpo as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
    const real = db.getFirstAsync;
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    db.getFirstAsync = (...args) => gate.then(() => real(...args));
    mockState.params = {};
    await screen.rerender(<CheckInScreen />);
    expect(screen.queryByRole('radio', { name: 'Good' })).toBeNull(); // nothing to tap, so no tap gets lost
    expect(screen.getByRole('button', DONE).props.accessibilityState.disabled).toBe(true);
    release();
    expect(await screen.findByText('Change your check-in')).toBeTruthy();
    expect(radio('Good').props.accessibilityState.checked).toBe(true);
  });

  it('TC-FR04-04 a check-in deleted while it was open is not changed', async () => {
    const id = await addToday();
    await open({ editId: id });
    await screen.findByText('Change your check-in');
    await softDeleteCheckIn(mockState.db!.asExpo, id);
    await press('radio', 'Great');
    await fireEvent.press(screen.getByRole('button', DONE));
    expect(await screen.findByText("This check-in was deleted, so it can't be changed.")).toBeTruthy();
    expect(rows()[0].mood).toBe(4);
  });
});

describe('Delete this check-in', () => {
  const DELETE = 'Delete this check-in';

  it('TC-FR04-10 is only there for a saved check-in', async () => {
    await open();
    await screen.findByText('How are you feeling?');
    expect(screen.queryByRole('button', { name: DELETE })).toBeNull();
  });

  it('TC-FR04-10 asks first: Keep it changes nothing; Delete hides it and goes back, even with unsaved changes', async () => {
    await addToday();
    await open();
    await screen.findByText('Change your check-in');
    await press('radio', 'Great');
    await press('button', DELETE);
    expect(screen.getByText('Delete this check-in?')).toBeTruthy();
    await press('button', 'Keep it');
    expect(rows()[0].deleted_at).toBeNull();
    expect(mockState.left).toBe(false);
    await press('button', DELETE);
    await press('button', 'Delete');
    await waitFor(() => expect(mockState.left).toBe(true));
    expect(rows()).toHaveLength(1); // hidden, not removed
    expect(rows()[0]).toMatchObject({ mood: 4 });
    expect(rows()[0].deleted_at).not.toBeNull();
    expect(screen.queryByText('Discard this log?')).toBeNull();
  });

  it('TC-FR04-10 if deleting fails it says so, stays open and keeps the answers', async () => {
    await addToday();
    breakDb('runAsync', 'SET deleted_at');
    await open();
    await screen.findByText('Change your check-in');
    await press('radio', 'Great');
    await press('button', DELETE);
    await press('button', 'Delete');
    expect(await screen.findByText("Couldn't delete. Please try again.")).toBeTruthy();
    expect(mockState.left).toBe(false);
    expect(radio('Great').props.accessibilityState.checked).toBe(true);
    expect(rows()[0].deleted_at).toBeNull();
  });
});

describe('leaving', () => {
  it('TC-FR04-04 unchanged closes straight away; changed asks, and Discard saves nothing', async () => {
    await addToday();
    await open();
    await screen.findByText('Change your check-in');
    await press('radio', 'Great');
    await press('button', 'Close without saving');
    expect(screen.getByText('Discard this log?')).toBeTruthy();
    expect(mockState.left).toBe(false);
    await press('button', 'Keep editing');
    await press('radio', 'Good'); // back to how it was
    await press('button', 'Close without saving');
    expect(mockState.left).toBe(true);
    expect(rows()[0].mood).toBe(4);
  });

  it('TC-FR04-04 Discard closes the screen and saves nothing', async () => {
    await open();
    await screen.findByText('How are you feeling?');
    await press('radio', 'Great');
    await press('button', 'Close without saving');
    expect(mockState.left).toBe(false);
    await press('button', 'Discard');
    expect(mockState.left).toBe(true);
    expect(rows()).toHaveLength(0);
  });
});

describe('midnight passes while the screen is open', () => {
  const BEFORE = new Date(2027, 5, 15, 23, 58);
  const AFTER = new Date(2027, 5, 16, 0, 2);
  const savedAt = () => mockState.db!.raw.prepare('SELECT logged_at FROM check_in_log').all();

  it('TC-FR04-13 a new check-in belongs to the day DONE is tapped', async () => {
    jest.setSystemTime(BEFORE);
    await open();
    await screen.findByText('How are you feeling?');
    await press('radio', 'Good');
    jest.setSystemTime(AFTER);
    await fireEvent.press(screen.getByRole('button', DONE));
    await waitFor(() => expect(rows()).toHaveLength(1));
    expect(savedAt()).toEqual([{ logged_at: AFTER.toISOString() }]);
  });

  it('TC-FR04-13 an opened check-in is still the one that changes, and stays on its day', async () => {
    jest.setSystemTime(BEFORE);
    await addToday();
    await open();
    await screen.findByText('Change your check-in');
    await press('radio', 'Awful');
    jest.setSystemTime(AFTER);
    await fireEvent.press(screen.getByRole('button', DONE));
    await waitFor(() => expect(mockState.left).toBe(true));
    expect(rows()).toHaveLength(1);
    expect(rows()[0].mood).toBe(1);
    expect(savedAt()).toEqual([{ logged_at: BEFORE.toISOString() }]);
  });
});

describe('Saved and Undo', () => {
  it.each([
    ['Okay', 3, true],
    ['Meh', 2, false],
  ] as const)('TC-FR04-05 %s: Gus cheers only from Okay up', async (_name, mood, cheers) => {
    await openSaved(await addToday({ mood }));
    expect(await screen.findByText('Check-in saved.')).toBeTruthy();
    expect(screen.queryByLabelText('Gus the bean, cheering') !== null).toBe(cheers);
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(cheers ? 1 : 0);
  });

  it('TC-FR04-04 Undo hides it and reopens the form with the same answers; DONE saves a new one', async () => {
    const id = await addToday();
    await openSaved(id);
    await screen.findByText('Check-in saved.');
    await press('button', 'Logged by mistake? Undo');
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith({ pathname: '/check-in', params: { undoneId: id } }));
    expect(rows()[0].deleted_at).not.toBeNull();
    await screen.unmount();

    mockState.guard = { on: false, disabled: false, callback: null };
    await open({ undoneId: id });
    expect(await screen.findByText('How are you feeling?')).toBeTruthy();
    expect(radio('Good').props.accessibilityState.checked).toBe(true);
    await fireEvent.press(screen.getByRole('button', DONE));
    await waitFor(() => expect(rows()).toHaveLength(2));
    expect(rows().filter((r) => r.deleted_at === null)).toHaveLength(1);
  });
});

describe('Today', () => {
  it('TC-FR04-06 the Mood button opens the check-in, and its ring is empty until then', async () => {
    await render(<TodayScreen />);
    await screen.findByTestId('today-circles');
    await press('button', 'Mood check-in, not logged');
    expect(router.push).toHaveBeenCalledWith('/check-in');
  });

  it('TC-FR04-06 shows the check-in with its answers, and Edit and Delete work', async () => {
    const id = await addToday();
    await render(<TodayScreen />);
    expect(await screen.findByText('Mood: Good')).toBeTruthy();
    expect(screen.getByText('Stress 2 of 5 · Slept 7 h · Walk')).toBeTruthy();
    expect(screen.getByLabelText('Mood check-in, Good')).toBeTruthy();
    await press('button', /^\d.*Mood: Good/); // the row
    await press('button', /^Edit .*Mood: Good/);
    expect(router.push).toHaveBeenCalledWith({ pathname: '/check-in', params: { editId: id } });
    await press('button', /^Delete .*Mood: Good/);
    await press('button', 'Delete');
    await waitFor(() => expect(screen.queryByText('Mood: Good')).toBeNull());
    expect(rows()[0].deleted_at).not.toBeNull();
    expect(screen.getByLabelText('Mood check-in, not logged')).toBeTruthy();
  });

  it('TC-FR04-06 if the check-in can\'t be read: "Not loaded", a message and no entry count', async () => {
    breakDb('getAllAsync', 'FROM check_in_log');
    await render(<TodayScreen />);
    expect(await screen.findByText("Couldn't load today's check-in.")).toBeTruthy();
    expect(screen.getByLabelText('Mood check-in, not loaded')).toBeTruthy();
    expect(screen.queryByText(/Nothing is logged yet/)).toBeNull();
  });
});

describe('Large text', () => {
  // "Awful" in real Nunito is 41.7 dp wide at the normal font size.
  it.each([[320, 1.3], [360, 1.5], [360, 2], [412, 2]])('TC-EN02-11 %s dp wide, font size %s: each face has room for its name', async (width, fontScale) => {
    const window = Dimensions.get('window');
    Dimensions.set({ window: { ...window, width, fontScale } });
    try {
      await open();
      const face = await screen.findByRole('radio', { name: 'Awful' });
      expect(StyleSheet.flatten(face.props.style).width).toBeGreaterThanOrEqual(41.7 * fontScale);
    } finally {
      await act(async () => Dimensions.set({ window }));
    }
  });
});
