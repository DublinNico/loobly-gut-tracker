// =============================================================================
// Integration test: streak and XP on Today and Saved (Stage 8, FR-13 #17, FR-14 #18)
// -----------------------------------------------------------------------------
// The real screens, the real db/ functions and real SQL on an in-memory
// SQLite. Only navigation, ids, haptics and the database hook are faked.
// =============================================================================
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react-native';
import { Dimensions, StyleSheet } from 'react-native';
import { withDelay } from 'react-native-reanimated';

import TodayScreen from '@/app/(tabs)/index';
import SavedScreen from '@/app/saved';
import { insertMeal, insertReflux, insertStool, insertWater, saveCheckIn } from '@/db/db';
import { SQL } from '@/db/queries';
import { useProgress } from '@/hooks/useProgress';
import { pillFontLimit } from '@/lib/statsBar';
import { NO_SYMPTOMS } from '@/lib/stool';
import { createTestDb, type TestDb } from '@/tests/helpers/nodeSqliteDb';

const mockState: { db: TestDb | null; params: Record<string, string> } = { db: null, params: {} };
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockState.db!.asExpo }));
jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react') as typeof import('react');
  return {
    router: { push: jest.fn(), back: jest.fn(), replace: jest.fn() },
    useLocalSearchParams: () => mockState.params,
    useFocusEffect: (effect: () => void) => React.useEffect(effect, [effect]),
    usePreventRemove: () => () => {},
    Redirect: () => null,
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

// ---- Helpers -----------------------------------------------------------------
const db = () => mockState.db!.asExpo;
/** Noon, `n` days before the tests' fixed "today" (15 June 2027). */
const daysAgo = (n: number) => new Date(2027, 5, 15 - n, 12, 0);
const addStool = (n = 0, symptoms = NO_SYMPTOMS) =>
  insertStool(db(), { passed: true, bristolType: 4, loggedAt: daysAgo(n), symptoms });

/** Makes reads whose SQL contains `match` fail; returns the repair. */
function breakReads(match: string) {
  const target = db() as unknown as { getAllAsync: (sql: string, ...rest: unknown[]) => Promise<unknown> };
  const real = target.getAllAsync;
  target.getAllAsync = (sql, ...rest) =>
    sql.includes(match) ? Promise.reject(new Error('disk I/O error')) : real(sql, ...rest);
  return () => {
    target.getAllAsync = real;
  };
}
const DAYS_QUERY = 'UNION SELECT';

/** A row of the day's log, by what TalkBack reads: "09:30, Type 4: Smooth and soft". A tap shows its Edit and Delete. */
const logRow = (title: string) => new RegExp(`^\\d\\d:\\d\\d.*${title}`);
async function openToday() {
  await render(<TodayScreen />);
  await screen.findByTestId('today-circles');
}
async function openSaved(id: string, extra: Record<string, string> = {}) {
  mockState.params = { id, ...extra };
  await render(<SavedScreen />);
}

beforeEach(() => {
  // Only the clock is fake (a fixed local midday); timers stay real.
  jest.useFakeTimers({
    doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'hrtime', 'performance'],
  });
  jest.setSystemTime(daysAgo(0));
  mockState.db = createTestDb();
  mockState.params = {};
  jest.clearAllMocks();
});
afterEach(() => {
  jest.useRealTimers();
  mockState.db!.raw.close();
});

// ---- Tests -------------------------------------------------------------------
describe('Today', () => {
  it('TC-FR13-05 nothing logged: 0 days and 0 XP', async () => {
    await openToday();
    expect(await screen.findByLabelText('Streak, 0 days')).toBeTruthy();
    expect(screen.getByLabelText('XP, 0')).toBeTruthy();
  });

  it('TC-FR13-05 Scenario 1: a log on each of the last 5 days shows 5, and 50 XP', async () => {
    for (let n = 0; n < 5; n++) await addStool(n);
    await openToday();
    expect(within(await screen.findByLabelText('Streak, 5 days')).getByText('5 days')).toBeTruthy();
    expect(within(screen.getByLabelText('XP, 50')).getByText('50 XP')).toBeTruthy();
  });

  it('TC-FR13-05 Scenario 2: missed yesterday, logged today shows 1', async () => {
    for (const n of [0, 2, 3]) await addStool(n);
    await openToday();
    expect(await screen.findByLabelText('Streak, 1 day')).toBeTruthy();
  });

  it('TC-FR13-05 Delete lowers the streak and XP', async () => {
    await addStool(0);
    await openToday();
    expect(await screen.findByLabelText('XP, 10')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: logRow('Type 4:') }));
    await fireEvent.press(screen.getByRole('button', { name: /^Delete/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    expect(await screen.findByLabelText('XP, 0')).toBeTruthy();
    expect(screen.getByLabelText('Streak, 0 days')).toBeTruthy();
  });

  it("TC-FR13-05 water: the day's first glass gives the streak and 10 XP, the second no more, and removing them takes both back", async () => {
    await openToday();
    const add = () => fireEvent.press(screen.getByRole('button', { name: /^Add a glass of water/ }));
    await add();
    expect(await screen.findByLabelText('XP, 10')).toBeTruthy();
    expect(screen.getByLabelText('Streak, 1 day')).toBeTruthy();
    await add();
    await screen.findByLabelText(/, 2 glasses today$/);
    expect(screen.getByLabelText('XP, 10')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /^Today's water/ }));
    const removeLast = () => fireEvent.press(screen.getByRole('button', { name: 'Remove the last glass of water' }));
    await removeLast();
    await screen.findByLabelText(/, 1 glass today$/);
    expect(screen.getByLabelText('XP, 10')).toBeTruthy();
    await removeLast();
    expect(await screen.findByLabelText('XP, 0')).toBeTruthy();
    expect(screen.getByLabelText('Streak, 0 days')).toBeTruthy();
  });

  it('TC-FR13-05 a failed read shows "–", never 0, and the rest of Today still opens', async () => {
    await addStool(0);
    breakReads(DAYS_QUERY);
    await openToday();
    expect(within(await screen.findByLabelText('Streak, not loaded')).getByText('–')).toBeTruthy();
    expect(within(screen.getByLabelText('XP, not loaded')).getByText('– XP')).toBeTruthy();
    expect(screen.getByLabelText(logRow('Type 4:'))).toBeTruthy();
  });

  it('TC-FR13-05 "Try again" for water brings the streak and XP back too', async () => {
    await addStool(0);
    // Both the water total and the logged days fail once.
    const repairDays = breakReads(DAYS_QUERY);
    const target = db() as unknown as { getFirstAsync: (sql: string, ...rest: unknown[]) => Promise<unknown> };
    const real = target.getFirstAsync;
    target.getFirstAsync = (sql, ...rest) =>
      sql === SQL.waterTotalForDay ? Promise.reject(new Error('disk I/O error')) : real(sql, ...rest);
    await openToday();
    expect(await screen.findByLabelText('XP, not loaded')).toBeTruthy();
    repairDays();
    target.getFirstAsync = real;
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByLabelText('XP, 10')).toBeTruthy();
    expect(screen.getByLabelText('Streak, 1 day')).toBeTruthy();
    expect(screen.getByLabelText(/, 0 glasses today$/)).toBeTruthy();
  });

  it('TC-FR13-09 the streak and XP each stay on one line, at the same size', async () => {
    await addStool(0);
    await openToday();
    const pills = ['1 day', '10 XP'].map((t) => within(screen.getByTestId('stats-bar')).getByText(t));
    for (const p of pills) expect(p.props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true });
    expect(new Set(pills.map((p) => p.props.maxFontSizeMultiplier)).size).toBe(1);
  });

  it("TC-FR13-10 the pills are fitted to the room Today's real layout leaves on a 320 dp phone", async () => {
    const window = Dimensions.get('window');
    Dimensions.set({ window: { ...window, width: 320, fontScale: 2 } });
    try {
      await addStool(0);
      await openToday();
      const row = screen.getByTestId('stats-bar');
      const styleOf = (el: typeof row) => StyleSheet.flatten([el.props.style, el.props.contentContainerStyle]);
      // The side padding of everything the pills sit in, as the screen draws it.
      let edges = 0;
      for (let box = row.parent; box; box = box.parent) edges += Number(styleOf(box)?.paddingHorizontal ?? 0);
      expect(edges).toBeGreaterThan(0);
      const pill = styleOf(screen.getByLabelText('XP, 10'));
      const darkSwitch = styleOf(screen.getByRole('switch', { name: 'Dark mode' }));
      const gap = Number(styleOf(row).gap);
      const flame = 18 + Number(pill.gap);
      const room = 320 - 2 * edges - 4 * (Number(pill.paddingHorizontal) + Number(pill.borderWidth ?? 0)) - flame - 2 * gap - Number(darkSwitch.width);
      const limit = pillFontLimit(['1 day', '10 XP'], room);
      expect(limit).toBeGreaterThan(1);
      expect(within(row).getByText('10 XP').props.maxFontSizeMultiplier).toBeCloseTo(limit);
    } finally {
      // Today is still on screen, so its redraw must happen inside act.
      await act(async () => Dimensions.set({ window }));
    }
  });
});

describe('Saved', () => {
  it('TC-FR13-06 Scenario 3: a stool shows its streak and +10 XP', async () => {
    await addStool(1);
    await openSaved(await addStool(0));
    expect(within(await screen.findByLabelText('Streak, 2 days')).getByText('2 days in a row')).toBeTruthy();
    expect(within(screen.getByLabelText('XP earned, 10')).getByText('+10 XP')).toBeTruthy();
  });

  it('TC-FR13-11 this week has seven circles, ticked only on days with a log (today is a Tuesday)', async () => {
    await addStool(2); // last Sunday: another week
    await openSaved(await addStool(0));
    await screen.findByTestId('reward-tiles');
    const circles = (kind: 'logged' | 'empty') =>
      screen.queryAllByTestId(new RegExp(`^week-.*-${kind}$`), { includeHiddenElements: true }).map((c) => c.props.testID);
    expect(circles('logged')).toEqual(['week-2027-06-15-logged']);
    expect(circles('empty')).toHaveLength(6);
    expect(screen.getByLabelText('Days with a log this week: Tuesday')).toBeTruthy();
  });

  it('TC-FR14-05 Saved is laid out from the top, so Gus stays still when the cards arrive', async () => {
    await openSaved(await addStool(0));
    const content = StyleSheet.flatten(screen.getByTestId('saved-content').props.contentContainerStyle);
    expect(content?.justifyContent ?? 'flex-start').toBe('flex-start');
  });

  it('TC-FR13-06 a meal, a heartburn episode and a check-in show them too', async () => {
    const loggedAt = daysAgo(0);
    const saved: [string, string][] = [
      [await insertMeal(db(), { loggedAt, mealType: 'lunch', tags: ['gluten'], description: null }), 'meal'],
      [await insertReflux(db(), { loggedAt, severity: 3, tags: [] }), 'reflux'],
      [(await saveCheckIn(db(), { loggedAt, mood: 1, stress: null, sleepHours: null, movement: null })).id, 'checkin'],
    ];
    for (const [id, kind] of saved) {
      mockState.params = { id, kind };
      const view = await render(<SavedScreen />);
      expect(await screen.findByLabelText('XP earned, 10')).toBeTruthy();
      expect(screen.getByLabelText('Streak, 1 day')).toBeTruthy();
      await view.unmount();
    }
  });

  it('TC-FR13-06 never beside a GP card', async () => {
    await openSaved(await addStool(0, { ...NO_SYMPTOMS, blood: true }), { redFlag: '1' });
    expect(await screen.findByTestId('gp-card')).toBeTruthy();
    expect(await screen.findByText('Logged.')).toBeTruthy();
    expect(screen.queryByTestId('reward-tiles')).toBeNull();
  });

  it('TC-FR13-06 never beside the heartburn GP card either', async () => {
    const id = await insertReflux(db(), { loggedAt: daysAgo(0), severity: 3, tags: ['trouble_swallowing'] });
    await openSaved(id, { kind: 'reflux' }); // no redFlag param: the entry itself must be enough
    expect(await screen.findByTestId('gp-card')).toBeTruthy();
    expect(screen.queryByTestId('reward-tiles')).toBeNull();
  });

  it('TC-FR13-05 Undo on Saved takes the XP and the streak back', async () => {
    await addStool(1);
    mockState.params = { id: await addStool(0) };
    const saved = await render(<SavedScreen />);
    expect(await screen.findByLabelText('Streak, 2 days')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Logged by mistake? Undo' }));
    await saved.unmount();
    await openToday();
    expect(await screen.findByLabelText('XP, 10')).toBeTruthy();
    expect(screen.getByLabelText('Streak, 1 day')).toBeTruthy(); // yesterday's log is left
  });

  it('TC-FR13-06 the streak can\'t be read: "–", and the XP still shows', async () => {
    const id = await addStool(0);
    breakReads(DAYS_QUERY);
    await openSaved(id);
    expect(await screen.findByLabelText('Streak, not loaded')).toBeTruthy();
    expect(screen.getByLabelText('XP earned, 10')).toBeTruthy();
  });

  it('TC-FR14-03 the week and XP pop in after 300ms; with Reduce Motion they are just there', async () => {
    const id = await addStool(0);
    const popped = () => jest.mocked(withDelay).mock.calls.some(([ms]) => ms === 300);
    mockState.params = { id };
    const view = await render(<SavedScreen />);
    await screen.findByTestId('reward-tiles');
    expect(popped()).toBe(true);
    await view.unmount();

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { useReducedMotion } = require('react-native-reanimated') as { useReducedMotion: jest.Mock };
    useReducedMotion.mockReturnValue(true);
    jest.mocked(withDelay).mockClear();
    try {
      await render(<SavedScreen />);
      await screen.findByTestId('reward-tiles');
      expect(popped()).toBe(false);
    } finally {
      useReducedMotion.mockReturnValue(false);
    }
  });
});

describe('useProgress', () => {
  it('TC-FR13-05 a slow older read never replaces a newer one', async () => {
    const target = db() as unknown as { getAllAsync: (sql: string, ...rest: unknown[]) => Promise<unknown> };
    const real = target.getAllAsync;
    let releaseFirst = () => {};
    let calls = 0;
    target.getAllAsync = async (sql, ...rest) => {
      const answer = await real(sql, ...rest);
      if (++calls === 1) await new Promise<void>((resolve) => (releaseFirst = resolve));
      return answer;
    };
    const { result } = await renderHook(() => useProgress(db()));
    let first: Promise<void> = Promise.resolve();
    await act(async () => {
      first = result.current.load(); // sees no logs, answers last
    });
    await insertWater(db());
    await act(async () => {
      await result.current.load();
    });
    await waitFor(() => expect(result.current.streak).toBe(1));
    await act(async () => {
      releaseFirst();
      await first;
    });
    expect(result.current).toMatchObject({ streak: 1, xp: 10 });
  });
});
