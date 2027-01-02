// =============================================================================
// Integration test: the chart on Insights (Stage 11, FR-15 #19)
// -----------------------------------------------------------------------------
// The real screen, the real db/ functions and real SQL on an in-memory SQLite.
// The date is fixed: Thursday 31 December 2026, so the week is 28 Dec to 3 Jan.
// =============================================================================
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState, Dimensions, StyleSheet } from 'react-native';
import { useReducedMotion, withDelay } from 'react-native-reanimated';

import InsightsScreen from '@/app/(tabs)/insights';
import { insertStool, softDeleteStool } from '@/db/db';
import { SQL } from '@/db/queries';
import { NO_SYMPTOMS, type BristolType } from '@/lib/stool';
import { createTestDb, type TestDb } from '@/tests/helpers/nodeSqliteDb';
import { palettes } from '@/theme';

const mockState: { db: TestDb | null; focus: () => void } = { db: null, focus: () => {} };
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockState.db!.asExpo }));
jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react') as typeof import('react');
  return {
    router: { push: jest.fn() },
    // The last one on the screen is the chart's; calling it = coming back to the tab.
    useFocusEffect: (effect: () => void) =>
      React.useEffect(() => {
        mockState.focus = effect;
        effect();
      }, [effect]),
  };
});
jest.mock('@/db/key', () => ({ DB_KEY_PATTERN: /^[0-9a-f]{64}$/, getOrCreateDbKey: jest.fn() }));
let mockUuid = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${++mockUuid}` }));

/** Fakes the date only; every timer stays real. */
const setNow = (now: Date) =>
  jest.useFakeTimers({
    now,
    doNotFake: [
      'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate',
      'nextTick', 'queueMicrotask', 'performance', 'hrtime', 'requestAnimationFrame', 'cancelAnimationFrame',
    ],
  });
const db = () => mockState.db!.asExpo;
/** A stool at 9:00 on a day of December 2026; null = "Nothing passed". */
const add = (day: number, type: BristolType | null) => {
  const loggedAt = new Date(2026, 11, day, 9);
  return type === null
    ? insertStool(db(), { passed: false, loggedAt, symptoms: NO_SYMPTOMS })
    : insertStool(db(), { passed: true, bristolType: type, loggedAt, symptoms: NO_SYMPTOMS });
};
const open = async () => {
  await render(<InsightsScreen />);
  await screen.findByTestId('stool-chart');
};
const HIDDEN = { includeHiddenElements: true }; // the drawing is hidden from TalkBack
const dot = (id: string) => screen.queryByTestId(id, HIDDEN);

/** The reference phone at a font size setting (Jest's own window has x2). */
const realWindow = Dimensions.get('window');
const setFontScale = (fontScale: number) => Dimensions.set({ window: { ...realWindow, width: 412, height: 892, fontScale } });

beforeEach(() => {
  setFontScale(1);
  setNow(new Date(2026, 11, 31, 12));
  mockState.db = createTestDb();
});
afterEach(() => {
  mockState.db!.raw.close();
  jest.useRealTimers();
  Dimensions.set({ window: realWindow });
  jest.mocked(useReducedMotion).mockReturnValue(false);
});

describe('The week', () => {
  it('TC-FR15-09 Scenario 1: a dot per day in its colour, with its average, and the healthy days', async () => {
    await add(28, 3);
    await add(28, 4);
    await add(29, 2);
    await add(30, 6);
    await open();
    expect(screen.getByText('1 healthy day out of 3 logged')).toBeTruthy();
    expect(screen.getByText('28 Dec to 3 Jan')).toBeTruthy();
    expect(screen.getByText('3.5', HIDDEN)).toBeTruthy();
    for (const [id, colour] of [['28-healthy', 'healthy'], ['29-hard', 'hard'], ['30-loose', 'loose']] as const) {
      expect(StyleSheet.flatten(dot(`dot-2026-12-${id}`)!.props.style).backgroundColor).toBe(palettes.light[colour]);
    }
    expect(screen.getByLabelText('Monday 28 December, healthy stool, average type 3.5')).toBeTruthy();
    expect(screen.getByLabelText('Today, no stool logged')).toBeTruthy();
    expect(screen.getByLabelText('Friday 1 January 2027, still to come')).toBeTruthy();
    expect(screen.getAllByTestId('chart-line', HIDDEN)).toHaveLength(2);
  });

  it('TC-FR15-09 with very large text the number is a whole type; TalkBack still hears the average', async () => {
    setFontScale(2);
    await add(28, 3);
    await add(28, 4);
    await open();
    expect(screen.getByText('4', HIDDEN)).toBeTruthy();
    expect(screen.getByLabelText('Monday 28 December, healthy stool, average type 3.5')).toBeTruthy();
  });

  it('TC-FR15-10 a day with a hard and a loose stool has both dots, and is not healthy', async () => {
    await add(30, 1);
    await add(30, 7);
    await open();
    expect(dot('dot-2026-12-30-hard')).toBeTruthy();
    expect(dot('dot-2026-12-30-loose')).toBeTruthy();
    expect(dot('dot-2026-12-30-healthy')).toBeNull();
    expect(screen.getByText('0 healthy days out of 1 logged')).toBeTruthy();
  });

  it('TC-FR15-11 Scenario 3: last poo 3 days ago, nothing passed since', async () => {
    await add(28, 4);
    await add(30, null);
    await open();
    expect(screen.getByText('3 days since your last logged poo.')).toBeTruthy();
    expect(dot('tried-2026-12-30')).toBeTruthy();
    expect(screen.getByLabelText('Yesterday, tried, nothing passed')).toBeTruthy();
    expect(screen.getByText(/^A ring marks a day you tried/)).toBeTruthy();
    expect(screen.getByText('1 healthy day out of 2 logged')).toBeTruthy();
  });

  it('TC-FR15-12 nothing logged: no made-up dots or numbers', async () => {
    await open();
    expect(screen.getByText('No stools logged this week yet.')).toBeTruthy();
    expect(screen.getByText('No poos logged yet.')).toBeTruthy();
    expect(screen.queryAllByTestId(/^(dot|tried)-/, HIDDEN)).toHaveLength(0);
    expect(screen.queryByText(/^A ring marks/)).toBeNull();
  });

  it('TC-FR15-12 coming back after an undo takes its dot away', async () => {
    const id = await add(31, 6);
    await open();
    expect(dot('dot-2026-12-31-loose')).toBeTruthy();
    await softDeleteStool(db(), id);
    await act(async () => mockState.focus());
    expect(await screen.findByText('No stools logged this week yet.')).toBeTruthy();
    expect(dot('dot-2026-12-31-loose')).toBeNull();
  });
});

describe('Week and Month', () => {
  it('TC-FR15-13 Scenario 2: Month shows the whole month, and its dots come in one after another', async () => {
    await add(1, 4);
    await add(28, 4);
    await open();
    expect(dot('dot-2026-12-01-healthy')).toBeNull();
    jest.mocked(withDelay).mockClear();
    await fireEvent.press(screen.getByRole('radio', { name: 'Month' }));
    expect(await screen.findByText('December 2026')).toBeTruthy();
    expect(screen.getByText('2 healthy days out of 2 logged')).toBeTruthy();
    expect(screen.getByLabelText('Chart of December: 2 days with healthy stools')).toBeTruthy();
    expect(dot('dot-2026-12-01-healthy')).toBeTruthy();
    const delays = jest.mocked(withDelay).mock.calls.map(([ms]) => ms);
    expect(delays).toEqual(expect.arrayContaining([0, 27 * 8]));
  });

  it('TC-FR15-13 with Reduce Motion the dots are simply there', async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    await add(28, 4);
    jest.mocked(withDelay).mockClear();
    await open();
    expect(dot('dot-2026-12-28-healthy')).toBeTruthy();
    expect(withDelay).not.toHaveBeenCalled();
  });

  it('TC-FR15-14 opened again the next Monday, it moves on to the new week', async () => {
    const listen = jest.mocked(AppState.addEventListener); // already a stand-in in Jest
    listen.mockClear();
    await add(28, 4);
    await open();
    setNow(new Date(2027, 0, 4, 8));
    await act(async () => listen.mock.calls.forEach(([, heard]) => heard('active')));
    expect(await screen.findByText('4 Jan to 10 Jan')).toBeTruthy();
    expect(screen.getByText('7 days since your last logged poo.')).toBeTruthy();
  });
});

it('TC-FR15-18 Month then quickly Week: the slow month read never replaces the week', async () => {
  await add(1, 4);
  await add(28, 4);
  await open();
  const target = db() as unknown as { getAllAsync: (sql: string, args: unknown[]) => Promise<unknown> };
  const real = target.getAllAsync.bind(target);
  let finishMonth = () => {};
  target.getAllAsync = async (sql, args) => {
    // Hold back only the chart's read that starts on the 1st: the month.
    if (sql === SQL.stoolFacts && args[2] === '2026-12-01') await new Promise<void>((done) => (finishMonth = done));
    return real(sql, args);
  };
  await fireEvent.press(screen.getByRole('radio', { name: 'Month' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Week' }));
  await act(async () => finishMonth());
  expect(screen.getByText('28 Dec to 3 Jan')).toBeTruthy();
  expect(screen.queryByText('December 2026')).toBeNull();
  expect(dot('dot-2026-12-01-healthy')).toBeNull();
});

it('TC-FR15-15 a failed read says so, the badges still show, and Try again works', async () => {
  await add(28, 4);
  const target = db() as unknown as { getAllAsync: (sql: string, ...rest: unknown[]) => Promise<unknown> };
  const real = target.getAllAsync;
  target.getAllAsync = (sql, ...rest) =>
    sql === SQL.stoolFacts ? Promise.reject(new Error('disk I/O error')) : real.call(target, sql, ...rest);
  await render(<InsightsScreen />);
  expect(await screen.findByText("Couldn't load your chart.")).toBeTruthy();
  expect(screen.queryByTestId('stool-chart')).toBeNull();
  expect(await screen.findByLabelText(/^First log, earned/)).toBeTruthy();
  target.getAllAsync = real;
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('1 healthy day out of 1 logged')).toBeTruthy();
  expect(screen.queryByText("Couldn't load your chart.")).toBeNull();
});
