// Integration test: the water goal on Today (#53, FR-05/FR-13)
// - the "goal reached" popup: once a day, only after a + that reaches the goal
// - the goal picker: tap the water row, pick, SAVE; the row and bar follow
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import TodayScreen from '@/app/(tabs)/index';
import { useTodayWater } from '@/hooks/useTodayWater';
import { useWaterGoal } from '@/hooks/useWaterGoal';
import { getWaterGoal, markWaterGoalCelebrated, setWaterGoal } from '@/db/db';
import { SQL, waterInsertParams } from '@/db/queries';
import { dayRange } from '@/lib/today';
import { WATER_GOAL_REACHED, WATER_GOAL_SAFETY } from '@/lib/water';
import { createTestDb, type TestDb } from '@/tests/helpers/nodeSqliteDb';

// ---- Fakes for the edges ----------------------------------------------------
const mockState: { db: TestDb | null } = { db: null };
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockState.db!.asExpo }));
jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react') as typeof import('react');
  return {
    router: { push: jest.fn(), back: jest.fn(), replace: jest.fn() },
    useLocalSearchParams: () => ({}),
    useFocusEffect: (effect: () => void) => React.useEffect(effect, [effect]),
  };
});
jest.mock('@/db/key', () => ({ DB_KEY_PATTERN: /^[0-9a-f]{64}$/, getOrCreateDbKey: jest.fn() }));
let mockUuid = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${++mockUuid}` }));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success' },
}));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Haptics = require('expo-haptics') as { notificationAsync: jest.Mock };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Reanimated = require('react-native-reanimated') as { useReducedMotion: jest.Mock; withSequence: jest.Mock };

// ---- Helpers -----------------------------------------------------------------
const db = () => mockState.db!.asExpo;
function addGlasses(n: number) {
  for (let i = 0; i < n; i++) mockState.db!.raw.prepare(SQL.insertWater).run(...waterInsertParams(`g${i}`, 250, new Date()));
}
const waterButton = () => screen.getByRole('button', { name: /^Add a glass of water/ });
const minus = () => screen.getByRole('button', { name: 'Remove the last glass of water' });
const popup = () => screen.queryByText(WATER_GOAL_REACHED);
async function openToday() {
  await render(<TodayScreen />);
  await screen.findByText('Your entries for today will show here.');
  await screen.findByText(/ml today|L today/);
}
async function tapPlus() {
  await fireEvent.press(waterButton());
  await act(async () => {}); // the save, then the once-a-day check
  await act(async () => {});
}

beforeEach(() => {
  // A fixed local midday (only the clock is fake; timers stay real).
  jest.useFakeTimers({
    doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'hrtime', 'performance'],
  });
  jest.setSystemTime(new Date(2026, 5, 15, 12, 0));
  mockState.db = createTestDb();
  jest.clearAllMocks();
  Reanimated.useReducedMotion.mockReturnValue(false);
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  mockState.db!.raw.close();
});

// ---- Tests -------------------------------------------------------------------
describe('"Goal reached" popup', () => {
  it('TC-FR05-13 the + that reaches the goal shows cheering Gus, confetti, the message and a success buzz', async () => {
    addGlasses(7); // 1.75 L
    await openToday();
    expect(popup()).toBeNull();
    await tapPlus(); // 2 L
    expect(popup()).toBeTruthy();
    expect(within(screen.getByTestId('goal-celebration')).getByText('2 L today')).toBeTruthy();
    expect(screen.getAllByTestId('confetti-piece', { includeHiddenElements: true })).toHaveLength(10);
    expect(Haptics.notificationAsync).toHaveBeenCalledWith('success');
    expect((await getWaterGoal(db())).celebratedOn).toBe(dayRange(new Date()).day); // remembered
  });

  it('TC-FR05-13 "Thanks, Gus" and a tap outside both close it', async () => {
    addGlasses(7);
    await openToday();
    await tapPlus();
    await fireEvent.press(screen.getByRole('button', { name: 'Thanks, Gus' }));
    expect(popup()).toBeNull();
    // Shown again (a new day) and closed by tapping the dimmed part.
    jest.setSystemTime(new Date(2026, 5, 16, 12, 0));
    await tapPlus(); // the new day's total is re-read...
    // ...so build up to the goal on this day.
    for (let i = 0; i < 7; i++) await tapPlus();
    expect(popup()).toBeTruthy();
    await fireEvent.press(screen.getByTestId('goal-celebration-scrim'));
    expect(popup()).toBeNull();
  });

  it('TC-FR05-13 once a day: − then + over the goal again doesn\'t repeat it', async () => {
    addGlasses(7);
    await openToday();
    await tapPlus();
    await fireEvent.press(screen.getByRole('button', { name: 'Thanks, Gus' }));
    await fireEvent.press(minus());
    await act(async () => {});
    await tapPlus(); // 2 L again
    expect(popup()).toBeNull();
    // After a restart the saved day stops it: see "already celebrated today (saved)".
  });

  it('TC-FR05-13 never on opening Today already over the goal, or for + past it', async () => {
    addGlasses(9); // 2.25 L, reached earlier (e.g. before an update)
    await openToday();
    expect(popup()).toBeNull();
    await tapPlus();
    expect(popup()).toBeNull();
  });

  it('TC-FR05-13 already celebrated today (saved, e.g. before a restart): no popup', async () => {
    await markWaterGoalCelebrated(db(), dayRange(new Date()).day);
    addGlasses(7);
    await openToday();
    await tapPlus();
    expect(popup()).toBeNull();
  });

  it('TC-FR05-13 Reduce Motion: the popup shows, with no confetti and no jump (the buzz stays)', async () => {
    Reanimated.useReducedMotion.mockReturnValue(true);
    addGlasses(7);
    await openToday();
    Reanimated.withSequence.mockClear();
    await tapPlus();
    expect(popup()).toBeTruthy();
    expect(screen.queryAllByTestId('confetti-piece', { includeHiddenElements: true })).toHaveLength(0);
    expect(Reanimated.withSequence).not.toHaveBeenCalled(); // Gus stays still
    expect(Haptics.notificationAsync).toHaveBeenCalledWith('success');
  });

  it('TC-FR05-13 with motion on, Gus does his cheer: a crouch (squash down) before the jump, then the jump', async () => {
    addGlasses(7);
    await openToday();
    Reanimated.withSequence.mockClear();
    await tapPlus();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const R = require('react-native-reanimated') as { withTiming: jest.Mock };
    const timings = R.withTiming.mock.calls.map((c) => c[0]);
    expect(timings).toEqual(expect.arrayContaining([-24, 0.9, 1.08, 0.86])); // jump up 24; crouch 0.9 tall; land squash
    expect(Reanimated.withSequence).toHaveBeenCalled();
  });

  it('TC-FR05-13 TalkBack reads the message and the Thanks button, not one big "Close"', async () => {
    addGlasses(7);
    await openToday();
    await tapPlus();
    expect(screen.queryByLabelText('Close')).toBeNull();
    // Neither the dimmed area nor the card is one TalkBack stop.
    expect(screen.getByTestId('goal-celebration-scrim').props.accessible).toBe(false);
    expect(screen.getByTestId('goal-celebration').props.accessible).toBe(false);
    expect(screen.getByRole('header', { name: "Well done! You've hit your water goal!" })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Thanks, Gus' })).toBeTruthy();
  });

  it('TC-FR05-13 an earlier glass that fails to save stops the popup (Gus never celebrates 1.75 L)', async () => {
    addGlasses(6); // 1.5 L
    const { result } = await renderHook(() => useTodayWater(db()));
    await act(() => result.current.load());
    const raw = db() as unknown as { runAsync: (sql: string, params?: unknown[]) => Promise<unknown> };
    const real = raw.runAsync.bind(raw);
    let inserts = 0;
    raw.runAsync = (sql, params) => {
      if (!sql.includes('INSERT INTO water_log')) return real(sql, params);
      inserts += 1;
      return inserts === 1 ? Promise.reject(new Error('disk I/O error')) : real(sql, params);
    };
    await act(async () => {
      const a = result.current.add(2000); // 1.75 L shown, then its save fails
      const b = result.current.add(2000); // 2 L shown ("reached"), saved
      await Promise.all([a, b]);
    });
    raw.runAsync = real;
    expect(result.current.ml).toBe(1750);
    expect(result.current.goalReachedKey).toBe(0); // no popup
  });

  it('TC-FR05-12 the goal can\'t be read: the row says "Drink water" with "–", and there is no popup', async () => {
    addGlasses(7);
    const raw = db() as unknown as { getFirstAsync: (sql: string, ...rest: unknown[]) => Promise<unknown> };
    const real = raw.getFirstAsync.bind(raw);
    raw.getFirstAsync = (sql, ...rest) =>
      sql.includes('water_goal_ml') ? Promise.reject(new Error('disk I/O error')) : real(sql, ...rest);
    await openToday();
    expect(screen.getByRole('button', { name: "Drink water, couldn't load" })).toBeTruthy();
    expect(screen.queryByText(/\/ 2 L/)).toBeNull(); // never a guessed 2 L
    await tapPlus(); // 2 L
    expect(popup()).toBeNull();
    // The picker still opens, starting at the default 2 L.
    await fireEvent.press(screen.getByRole('button', { name: "Drink water, couldn't load" }));
    const sheet = within(screen.getByTestId('water-goal-sheet'));
    expect(sheet.getByRole('radio', { name: '2 L' }).props.accessibilityState).toMatchObject({ checked: true });
    raw.getFirstAsync = real;
  });

  it('TC-FR05-13 goal couldn\'t be read, then the same 3 L is saved: no second popup today', async () => {
    const today = dayRange(new Date()).day;
    await setWaterGoal(db(), 3000);
    await markWaterGoalCelebrated(db(), today);
    const raw = db() as unknown as { getFirstAsync: (sql: string, ...rest: unknown[]) => Promise<unknown> };
    const real = raw.getFirstAsync.bind(raw);
    let fail = true;
    raw.getFirstAsync = (sql, ...rest) => {
      if (fail && sql.includes('water_goal_ml')) {
        fail = false; // only the first read fails
        return Promise.reject(new Error('disk I/O error'));
      }
      return real(sql, ...rest);
    };
    const { result } = await renderHook(() => useWaterGoal(db()));
    await act(() => result.current.load());
    expect(result.current.goalMl).toBeNull();
    await act(() => result.current.saveGoal(3000));
    let claimed = true;
    await act(async () => {
      claimed = await result.current.claimCelebration(today);
    });
    raw.getFirstAsync = real;
    expect(claimed).toBe(false); // the database still says "celebrated today"
  });

  it('TC-FR05-13 goal couldn\'t be read, then a DIFFERENT goal is saved: reaching it still celebrates', async () => {
    const today = dayRange(new Date()).day;
    await setWaterGoal(db(), 3000);
    await markWaterGoalCelebrated(db(), today);
    const raw = db() as unknown as { getFirstAsync: (sql: string, ...rest: unknown[]) => Promise<unknown> };
    const real = raw.getFirstAsync.bind(raw);
    let fail = true;
    raw.getFirstAsync = (sql, ...rest) => {
      if (fail && sql.includes('water_goal_ml')) {
        fail = false;
        return Promise.reject(new Error('disk I/O error'));
      }
      return real(sql, ...rest);
    };
    const { result } = await renderHook(() => useWaterGoal(db()));
    await act(() => result.current.load());
    await act(() => result.current.saveGoal(2500)); // the database forgets "celebrated"
    let claimed = false;
    await act(async () => {
      claimed = await result.current.claimCelebration(today);
    });
    raw.getFirstAsync = real;
    expect(claimed).toBe(true);
  });

  it('TC-FR05-14 the goal can\'t be read: "Add another glass?" never asks (even at 4 L)', async () => {
    addGlasses(16); // 4 L
    const raw = db() as unknown as { getFirstAsync: (sql: string, ...rest: unknown[]) => Promise<unknown> };
    const real = raw.getFirstAsync.bind(raw);
    raw.getFirstAsync = (sql, ...rest) =>
      sql.includes('water_goal_ml') ? Promise.reject(new Error('disk I/O error')) : real(sql, ...rest);
    await openToday();
    await tapPlus();
    expect(screen.queryByText(/Add another glass\?/)).toBeNull();
    expect(screen.getByText('4.25 L today')).toBeTruthy(); // added straight away
    raw.getFirstAsync = real;
  });

  it('TC-FR05-13 the popup leaves out the amount line when today\'s total isn\'t known', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { GoalCelebration } = require('@/components/GoalCelebration') as typeof import('@/components/GoalCelebration');
    await render(<GoalCelebration visible totalMl={null} onClose={() => {}} />);
    expect(screen.getByText(WATER_GOAL_REACHED)).toBeTruthy();
    expect(screen.queryByText(/today$/)).toBeNull();
  });

  it('TC-FR05-13 the user\'s own goal: celebrates at 2.5 L, not at 2 L', async () => {
    await setWaterGoal(db(), 2500);
    addGlasses(7);
    await openToday();
    await tapPlus(); // 2 L
    expect(popup()).toBeNull();
    await tapPlus(); // 2.25 L
    await tapPlus(); // 2.5 L
    expect(popup()).toBeTruthy();
  });
});

describe('Daily water goal picker', () => {
  const row = (name: string) => screen.getByRole('button', { name });

  it('TC-FR05-12 tap the water row, pick 2.5 L, SAVE: the row, the bar and the database follow', async () => {
    await openToday();
    await fireEvent.press(row('Drink 2 L water, 0 ml / 2 L'));
    const sheet = within(screen.getByTestId('water-goal-sheet'));
    expect(sheet.getByText('Daily water goal')).toBeTruthy();
    expect(sheet.getByText(WATER_GOAL_SAFETY)).toBeTruthy(); // the safety line
    expect(sheet.getByRole('radio', { name: '2 L' }).props.accessibilityState).toMatchObject({ checked: true });
    await fireEvent.press(sheet.getByRole('radio', { name: '2.5 L' }));
    await fireEvent.press(sheet.getByRole('button', { name: 'SAVE' }));
    await act(async () => {});
    expect(screen.queryByTestId('water-goal-sheet')).toBeNull();
    expect(row('Drink 2.5 L water, 0 ml / 2.5 L')).toBeTruthy();
    expect((await getWaterGoal(db())).goalMl).toBe(2500);
  });

  it('TC-FR05-12 the water row says plainly that the goal can be set (and only that row)', async () => {
    await openToday();
    expect(screen.getAllByText('Set your water goal')).toHaveLength(1);
    expect(row('Drink 2 L water, 0 ml / 2 L').props.accessibilityHint).toBe('Set your water goal');
  });

  it('TC-FR05-13 after celebrating, a new goal can celebrate again the same day when it\'s reached', async () => {
    addGlasses(7);
    await openToday();
    await tapPlus(); // 2 L: popup
    await fireEvent.press(screen.getByRole('button', { name: 'Thanks, Gus' }));
    await fireEvent.press(row('Drink 2 L water, 2 L / 2 L, done'));
    await fireEvent.press(screen.getByRole('radio', { name: '2.5 L' }));
    await fireEvent.press(screen.getByRole('button', { name: 'SAVE' }));
    await act(async () => {});
    await tapPlus(); // 2.25 L
    expect(popup()).toBeNull();
    await tapPlus(); // 2.5 L: the new goal
    expect(popup()).toBeTruthy();
  });

  it('TC-FR05-12 Cancel changes nothing', async () => {
    await openToday();
    await fireEvent.press(row('Drink 2 L water, 0 ml / 2 L'));
    await fireEvent.press(screen.getByRole('radio', { name: '3 L' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(row('Drink 2 L water, 0 ml / 2 L')).toBeTruthy();
    expect((await getWaterGoal(db())).goalMl).toBeNull();
  });

  it('TC-FR05-12 the saved goal is there after a restart', async () => {
    await setWaterGoal(db(), 3000);
    await openToday();
    expect(row('Drink 3 L water, 0 ml / 3 L')).toBeTruthy();
  });

  it('TC-FR05-12 a failed save says so and keeps the picker open (nothing changes)', async () => {
    await openToday();
    await fireEvent.press(row('Drink 2 L water, 0 ml / 2 L'));
    mockState.db!.raw.exec('DROP TABLE user_profile');
    await fireEvent.press(screen.getByRole('radio', { name: '3 L' }));
    await fireEvent.press(screen.getByRole('button', { name: 'SAVE' }));
    await act(async () => {});
    expect(screen.getByText("Couldn't save your goal. Please try again.")).toBeTruthy();
    expect(screen.getByTestId('water-goal-sheet')).toBeTruthy();
    expect(row('Drink 2 L water, 0 ml / 2 L')).toBeTruthy();
  });

  it('TC-FR05-14 "Add another glass?" follows the goal: with 3 L it asks from 5 L, not 4 L', async () => {
    await setWaterGoal(db(), 3000);
    addGlasses(16); // 4 L
    await openToday();
    await tapPlus(); // no question at 4 L with a 3 L goal
    expect(screen.queryByText(/Add another glass\?/)).toBeNull();
    expect(screen.getByText('4.25 L today')).toBeTruthy();
  });
});
