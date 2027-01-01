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
import { WaterGoalSheet } from '@/components/WaterGoalSheet';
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
/** The sheet behind the amount under the Water circle. */
const openSheet = () => fireEvent.press(screen.getByRole('button', { name: /^Today's water/ }));
async function removeOne() {
  await openSheet();
  await fireEvent.press(screen.getByRole('button', { name: 'Remove the last glass of water' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
}
async function openPicker() {
  await openSheet();
  await fireEvent.press(screen.getByRole('button', { name: 'Change your goal' }));
}
const popup = () => screen.queryByText(WATER_GOAL_REACHED);
async function openToday() {
  await render(<TodayScreen />);
  await screen.findByText('Your entries for today will show here.');
  await screen.findByRole('button', { name: /^Add a glass of water, .* today$/ });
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
    expect(within(screen.getByTestId('goal-celebration')).getByText('8 glasses today')).toBeTruthy();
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
    await removeOne();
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

  it('TC-FR05-13 an earlier glass that fails to save stops the popup (Gus never celebrates 7 glasses)', async () => {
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
    expect(result.current.goalReached.key).toBe(0); // no popup
  });

  it('TC-FR05-13 the glass that would reach the goal fails, the next one is saved: the SAVED total reaches it, so it celebrates', async () => {
    addGlasses(7); // 1.75 L saved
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
      await Promise.all([result.current.add(2000), result.current.add(2000)]); // 2 L fails; 2.25 L shown, saved
    });
    raw.runAsync = real;
    expect(result.current.ml).toBe(2000); // 1.75 L + the one saved glass
    expect(result.current.goalReached).toMatchObject({ key: 1, day: dayRange(new Date()).day, goalMl: 2000 });
  });

  it('TC-FR05-13 a crossing keeps the day it was tapped on, even if its save ends after midnight', async () => {
    jest.setSystemTime(new Date(2026, 5, 15, 23, 59, 59));
    addGlasses(7);
    const { result } = await renderHook(() => useTodayWater(db()));
    await act(() => result.current.load());
    const raw = db() as unknown as { runAsync: (sql: string, params?: unknown[]) => Promise<unknown> };
    const real = raw.runAsync.bind(raw);
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    raw.runAsync = (sql, params) => (sql.includes('INSERT INTO water_log') ? gate.then(() => real(sql, params)) : real(sql, params));
    let adding!: Promise<void>;
    await act(async () => {
      adding = result.current.add(2000); // started, not awaited: its save waits on the gate
    });
    jest.setSystemTime(new Date(2026, 5, 16, 0, 0, 1)); // midnight passes during the save
    release();
    await act(() => adding);
    raw.runAsync = real;
    expect(result.current.goalReached.day).toBe('2026-06-15'); // Today ignores it: not today any more
  });

  it('TC-FR05-13 reaching the goal twice while the first claim is still saving shows the popup once (never cancelled)', async () => {
    addGlasses(7);
    await openToday();
    const raw = db() as unknown as { runAsync: (sql: string, params?: unknown[]) => Promise<unknown> };
    const real = raw.runAsync.bind(raw);
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    raw.runAsync = (sql, params) =>
      sql.includes('water_goal_celebrated_on') ? gate.then(() => real(sql, params)) : real(sql, params);
    await tapPlus(); // 2 L: the claim waits on its save
    await removeOne();
    await act(async () => {});
    await tapPlus(); // 2 L again, a second crossing
    expect(popup()).toBeNull();
    release();
    await act(async () => {});
    raw.runAsync = real;
    expect(popup()).toBeTruthy();
  });

  it('TC-FR05-13 a + saved during a − is never judged against the total before the −', async () => {
    addGlasses(7); // 1.75 L
    const { result } = await renderHook(() => useTodayWater(db()));
    await act(() => result.current.load());
    const raw = db() as unknown as { runAsync: (sql: string, params?: unknown[]) => Promise<unknown> };
    const real = raw.runAsync.bind(raw);
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    raw.runAsync = (sql, params) => (sql.includes('SET deleted_at') ? gate.then(() => real(sql, params)) : real(sql, params));
    let removing!: Promise<void>;
    let adding!: Promise<void>;
    await act(async () => {
      removing = result.current.removeLast(); // its transaction waits on the gate
      await new Promise((r) => setImmediate(r));
      adding = result.current.add(2000); // shows 2 L; its save waits for the removal
    });
    release();
    await act(async () => {
      await Promise.all([removing, adding]);
    });
    raw.runAsync = real;
    expect(result.current.ml).toBe(1750); // 1.75 − 0.25 + 0.25
    expect(result.current.goalReached.key).toBe(0); // 1.5 L -> 1.75 L never reaches 2 L
  });

  it('TC-FR05-13 a goal reload while a claim waits can\'t undo "celebrated today"', async () => {
    const day = dayRange(new Date()).day;
    let releaseRemoval!: () => void;
    const removal = new Promise<void>((r) => (releaseRemoval = r));
    const { result } = await renderHook(() => useWaterGoal(db(), { beforeWrite: () => removal }));
    await act(() => result.current.load());
    let first!: Promise<boolean>;
    await act(async () => {
      first = result.current.claimCelebration(day); // waits for the removal
    });
    await act(() => result.current.load()); // e.g. Today comes back into view meanwhile
    releaseRemoval();
    let firstAnswer = false;
    await act(async () => {
      firstAnswer = await first;
    });
    expect(firstAnswer).toBe(true);
    let second = true;
    await act(async () => {
      second = await result.current.claimCelebration(day);
    });
    expect(second).toBe(false);
  });

  it('TC-FR05-13 Today ignores a crossing from before a goal change', async () => {
    addGlasses(7);
    await openToday();
    const raw = db() as unknown as { runAsync: (sql: string, params?: unknown[]) => Promise<unknown> };
    const real = raw.runAsync.bind(raw);
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    raw.runAsync = (sql, params) => (sql.includes('INSERT INTO water_log') ? gate.then(() => real(sql, params)) : real(sql, params));
    await fireEvent.press(waterButton()); // 2 L shown; the glass is still saving
    raw.runAsync = real;
    await setWaterGoal(db(), 3000); // the goal changes (here straight in the database)...
    await openPicker(); // ...and Today learns it via the picker
    await fireEvent.press(screen.getByRole('radio', { name: '12 glasses' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    await act(async () => {});
    release(); // the 2 L crossing lands, for the old 2 L goal
    await act(async () => {});
    await act(async () => {});
    expect(popup()).toBeNull();
    expect((await getWaterGoal(db())).celebratedOn).toBeNull(); // not claimed either
  });

  it('TC-FR05-12 a goal read that started before a save can\'t put the old goal back', async () => {
    await setWaterGoal(db(), 2000);
    const raw = db() as unknown as { getFirstAsync: (sql: string, ...rest: unknown[]) => Promise<unknown> };
    const real = raw.getFirstAsync.bind(raw);
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    let slow = true;
    raw.getFirstAsync = (sql, ...rest) => {
      if (slow && sql.includes('water_goal_ml')) {
        slow = false;
        const old = real(sql, ...rest); // reads 2 L now...
        return gate.then(() => old); // ...but answers late
      }
      return real(sql, ...rest);
    };
    const { result } = await renderHook(() => useWaterGoal(db()));
    let loading!: Promise<void>;
    await act(async () => {
      loading = result.current.load(); // started, not awaited: its read answers late
    });
    await act(() => result.current.saveGoal(3000));
    release();
    await act(() => loading);
    raw.getFirstAsync = real;
    expect(result.current.goalMl).toBe(3000);
  });

  it('TC-FR05-12 the goal can\'t be read: only the amount shows, never a guessed 8 glasses, and there is no popup', async () => {
    addGlasses(7);
    const raw = db() as unknown as { getFirstAsync: (sql: string, ...rest: unknown[]) => Promise<unknown> };
    const real = raw.getFirstAsync.bind(raw);
    raw.getFirstAsync = (sql, ...rest) =>
      sql.includes('water_goal_ml') ? Promise.reject(new Error('disk I/O error')) : real(sql, ...rest);
    await openToday();
    expect(screen.getByRole('button', { name: "Today's water, 7 glasses" })).toBeTruthy();
    expect(screen.queryByText(/of 8/)).toBeNull(); // never a guessed 2 L
    expect(screen.getByText("Some of today's log couldn't be loaded.")).toBeTruthy();
    await tapPlus(); // 2 L
    expect(popup()).toBeNull();
    // The picker still opens, starting at the default 2 L.
    await openPicker();
    const sheet = within(screen.getByTestId('water-goal-sheet'));
    expect(sheet.getByRole('radio', { name: '8 glasses' }).props.accessibilityState).toMatchObject({ checked: true });
    raw.getFirstAsync = real;
  });

  it('TC-FR05-13 goal couldn\'t be read, then the same 12 glasses is saved: no second popup today', async () => {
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

  it('TC-FR05-14 the goal can\'t be read: "Add another glass?" never asks (even at 16 glasses)', async () => {
    addGlasses(16); // 4 L
    const raw = db() as unknown as { getFirstAsync: (sql: string, ...rest: unknown[]) => Promise<unknown> };
    const real = raw.getFirstAsync.bind(raw);
    raw.getFirstAsync = (sql, ...rest) =>
      sql.includes('water_goal_ml') ? Promise.reject(new Error('disk I/O error')) : real(sql, ...rest);
    await openToday();
    await tapPlus();
    expect(screen.queryByText(/Add another glass\?/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Add a glass of water, 17 glasses today' })).toBeTruthy(); // added straight away
    raw.getFirstAsync = real;
  });

  it('TC-FR05-13 the popup leaves out the amount line when today\'s total isn\'t known', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { GoalCelebration } = require('@/components/GoalCelebration') as typeof import('@/components/GoalCelebration');
    await render(<GoalCelebration visible totalMl={null} onClose={() => {}} />);
    expect(screen.getByText(WATER_GOAL_REACHED)).toBeTruthy();
    expect(screen.queryByText(/today$/)).toBeNull();
  });

  it('TC-FR05-13 the user\'s own goal: celebrates at 10 glasses, not at 8 glasses', async () => {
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

  it('TC-FR05-12 tap the amount, Change your goal, pick 10 glasses, Save: Today and the database follow', async () => {
    await openToday();
    await openPicker();
    const sheet = within(screen.getByTestId('water-goal-sheet'));
    expect(sheet.getByText('Daily water goal')).toBeTruthy();
    expect(sheet.getByText(WATER_GOAL_SAFETY)).toBeTruthy(); // the safety line
    expect(sheet.getByRole('radio', { name: '8 glasses' }).props.accessibilityState).toMatchObject({ checked: true });
    await fireEvent.press(sheet.getByRole('radio', { name: '10 glasses' }));
    await fireEvent.press(sheet.getByRole('button', { name: 'Save' }));
    await act(async () => {});
    expect(screen.queryByTestId('water-goal-sheet')).toBeNull();
    expect(row("Today's water, 0 of 10 glasses")).toBeTruthy();
    expect((await getWaterGoal(db())).goalMl).toBe(2500);
  });

  it('TC-FR05-12 TalkBack hears what the amount opens, and the sheet makes way for the picker', async () => {
    await openToday();
    expect(row("Today's water, 0 of 8 glasses").props.accessibilityHint).toBe('Remove water or change your goal');
    await openPicker();
    expect(screen.queryByTestId('water-sheet')).toBeNull();
    expect(screen.getByTestId('water-goal-sheet')).toBeTruthy();
  });

  it('TC-FR05-13 after celebrating, a new goal can celebrate again the same day when it\'s reached', async () => {
    addGlasses(7);
    await openToday();
    await tapPlus(); // 2 L: popup
    await fireEvent.press(screen.getByRole('button', { name: 'Thanks, Gus' }));
    await openPicker();
    await fireEvent.press(screen.getByRole('radio', { name: '10 glasses' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    await act(async () => {});
    await tapPlus(); // 2.25 L
    expect(popup()).toBeNull();
    await tapPlus(); // 2.5 L: the new goal
    expect(popup()).toBeTruthy();
  });

  it('TC-FR05-12 Cancel changes nothing', async () => {
    await openToday();
    await openPicker();
    await fireEvent.press(screen.getByRole('radio', { name: '12 glasses' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(row("Today's water, 0 of 8 glasses")).toBeTruthy();
    expect((await getWaterGoal(db())).goalMl).toBeNull();
  });

  it('TC-FR05-12 the saved goal is there after a restart', async () => {
    await setWaterGoal(db(), 3000);
    await openToday();
    expect(row("Today's water, 0 of 12 glasses")).toBeTruthy();
  });

  it('TC-FR05-12 a failed save says so and keeps the picker open (nothing changes)', async () => {
    await openToday();
    await openPicker();
    mockState.db!.raw.exec('DROP TABLE user_profile');
    await fireEvent.press(screen.getByRole('radio', { name: '12 glasses' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    await act(async () => {});
    expect(screen.getByText("Couldn't save your goal. Please try again.")).toBeTruthy();
    expect(screen.getByTestId('water-goal-sheet')).toBeTruthy();
    expect(row("Today's water, 0 of 8 glasses")).toBeTruthy();
  });

  it('TC-FR05-14 "Add another glass?" follows the goal: with 12 glasses it asks from 20 glasses, not 16 glasses', async () => {
    await setWaterGoal(db(), 3000);
    addGlasses(16); // 4 L
    await openToday();
    await tapPlus(); // no question at 4 L with a 3 L goal
    expect(screen.queryByText(/Add another glass\?/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Add a glass of water, 17 glasses today' })).toBeTruthy();
  });

  it('TC-FR05-14 with a 12 glasses goal and 20 glasses logged, + asks first and adds nothing until you say so', async () => {
    await setWaterGoal(db(), 3000);
    addGlasses(20); // 5 L
    await openToday();
    await fireEvent.press(waterButton());
    expect(screen.getByText("You've logged 20 glasses today. Add another glass?")).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add a glass of water, 20 glasses today' })).toBeTruthy(); // unchanged
    await fireEvent.press(screen.getByRole('button', { name: 'Add a glass' }));
    expect(await screen.findByRole('button', { name: 'Add a glass of water, 21 glasses today' })).toBeTruthy();
  });

  it('TC-FR05-12 Cancel during a slow save, then reopen: the old save finishing doesn\'t close the new picker', async () => {
    let finish!: () => void;
    const onSave = jest.fn((_ml: number) => new Promise<void>((r) => (finish = r)));
    const onClose = jest.fn();
    const { rerender } = await render(<WaterGoalSheet visible goalMl={2000} onSave={onSave} onClose={onClose} />);
    await fireEvent.press(screen.getByRole('radio', { name: '12 glasses' }));
    // Start the save without waiting for it (fireEvent would wait, and hold
    // every later update until it ends): call the button's own press handler.
    const saveButton = screen.getByRole('button', { name: 'Save' });
    await act(async () => {
      saveButton.props.onClick?.({ nativeEvent: {} });
    });
    expect(onSave.mock.calls).toEqual([[3000]]); // still saving
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    await rerender(<WaterGoalSheet visible={false} goalMl={2000} onSave={onSave} onClose={onClose} />);
    await rerender(<WaterGoalSheet visible goalMl={2000} onSave={onSave} onClose={onClose} />);
    await fireEvent.press(screen.getByRole('radio', { name: '10 glasses' }));
    await act(async () => finish());
    expect(onClose).toHaveBeenCalledTimes(1); // the new picker stays open
    expect(screen.getByRole('radio', { name: '10 glasses' }).props.accessibilityState).toMatchObject({ checked: true });
  });
});
