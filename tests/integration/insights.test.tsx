// =============================================================================
// Integration test: Insights (Stages 11 and 11b, FR-15 #19, FR-16 #20)
// -----------------------------------------------------------------------------
// The real screen, the real db/ functions and real SQL on an in-memory SQLite.
// The date is fixed: Thursday 31 December 2026, so the week is 28 Dec to 3 Jan.
// =============================================================================
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState, Dimensions, StyleSheet } from 'react-native';
import { useReducedMotion, withDelay } from 'react-native-reanimated';

import { router } from 'expo-router';

import InsightsScreen from '@/app/(tabs)/insights';
import { insertMeal, insertReflux, insertStool, saveCheckIn, softDeleteStool } from '@/db/db';
import { SQL } from '@/db/queries';
import { seedDevData } from '@/db/seed';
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
const bar = (id: string) => screen.queryByTestId(id, HIDDEN);

/** The reference phone at a font size setting (Jest's own window has x2). */
const realWindow = Dimensions.get('window');
const setFontScale = (fontScale: number, width = 412) => Dimensions.set({ window: { ...realWindow, width, height: 892, fontScale } });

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
  it('TC-FR15-09 Scenario 1: a bar per day in its colour, with its average, and the healthy days', async () => {
    await add(28, 3);
    await add(28, 4);
    await add(29, 2);
    await add(30, 6);
    await open();
    expect(screen.getByText('1 healthy day out of 3')).toBeTruthy();
    expect(screen.getByText('28 Dec to 3 Jan')).toBeTruthy();
    expect(screen.getByText('3.5', HIDDEN)).toBeTruthy();
    for (const [id, colour] of [['28-healthy', 'healthy'], ['29-hard', 'hard'], ['30-loose', 'loose']] as const) {
      expect(StyleSheet.flatten(bar(`bar-2026-12-${id}`)!.props.style).backgroundColor).toBe(palettes.light[colour]);
    }
    expect(screen.getByLabelText('Monday 28 December, healthy stool, average type 3.5')).toBeTruthy();
    expect(screen.getByLabelText('Today, no stool logged')).toBeTruthy();
    expect(screen.getByLabelText('Friday 1 January 2027, still to come')).toBeTruthy();
    // Looser is taller, and the key says what the colours mean.
    const height = (id: string) => StyleSheet.flatten(bar(`bar-2026-12-${id}`)!.props.style).height as number;
    expect([height('29-hard'), height('28-healthy'), height('30-loose')]).toEqual([56, 98, 168]);
    for (const word of ['Constipated', 'Healthy', 'Loose']) expect(screen.getByText(word, HIDDEN)).toBeTruthy();
  });

  it('TC-FR15-09 on a small phone with very large text the number is a whole type; TalkBack still hears the average', async () => {
    setFontScale(2, 320);
    await add(28, 3);
    await add(28, 4);
    await open();
    expect(screen.getByText('4', HIDDEN)).toBeTruthy();
    expect(screen.getByLabelText('Monday 28 December, healthy stool, average type 3.5')).toBeTruthy();
  });

  it('TC-FR15-10 a day with a hard and a loose stool has both bars, and is not healthy', async () => {
    await add(30, 1);
    await add(30, 7);
    await open();
    expect(bar('bar-2026-12-30-hard')).toBeTruthy();
    expect(bar('bar-2026-12-30-loose')).toBeTruthy();
    expect(bar('bar-2026-12-30-healthy')).toBeNull();
    expect(screen.getByText('0 healthy days out of 1')).toBeTruthy();
  });

  it('TC-FR15-11 "Nothing passed" is a very short bar: a logged day, but not a healthy one', async () => {
    await add(28, 4);
    await add(30, null);
    await open();
    const tried = StyleSheet.flatten(bar('tried-2026-12-30')!.props.style);
    expect(tried).toMatchObject({ height: 8, backgroundColor: palettes.light.hard });
    expect(screen.getByLabelText('Yesterday, tried, nothing passed')).toBeTruthy();
    expect(screen.getByText('1 healthy day out of 2')).toBeTruthy();
  });

  it('TC-FR15-12 nothing logged: no made-up bars or numbers', async () => {
    await open();
    expect(screen.getByText('No stools logged this week yet.')).toBeTruthy();
    expect(screen.queryAllByTestId(/^(bar|tried)-/, HIDDEN)).toHaveLength(0);
    expect(screen.getByLabelText('Heartburn, Not logged')).toBeTruthy();
    expect(screen.getByLabelText('Average sleep, Not logged')).toBeTruthy();
    expect(screen.getByText('Gus is looking for patterns')).toBeTruthy();
  });

  it('TC-FR15-12 coming back after an undo takes its bar away', async () => {
    const id = await add(31, 6);
    await open();
    expect(bar('bar-2026-12-31-loose')).toBeTruthy();
    await softDeleteStool(db(), id);
    await act(async () => mockState.focus());
    expect(await screen.findByText('No stools logged this week yet.')).toBeTruthy();
    expect(bar('bar-2026-12-31-loose')).toBeNull();
  });
});

describe('Week and Month', () => {
  it('TC-FR15-13 Scenario 2: Month shows the whole month, and its bars come in one after another', async () => {
    await add(1, 4);
    await add(28, 4);
    await open();
    expect(bar('bar-2026-12-01-healthy')).toBeNull();
    jest.mocked(withDelay).mockClear();
    await fireEvent.press(screen.getByRole('radio', { name: 'Month' }));
    expect(await screen.findByText('December 2026')).toBeTruthy();
    expect(screen.getByText('2 healthy days out of 2')).toBeTruthy();
    expect(screen.getByLabelText('Chart of December: 2 days with healthy stools')).toBeTruthy();
    expect(bar('bar-2026-12-01-healthy')).toBeTruthy();
    const delays = jest.mocked(withDelay).mock.calls.map(([ms]) => ms);
    expect(delays).toEqual(expect.arrayContaining([0, 27 * 8]));
  });

  it('TC-FR15-13 with Reduce Motion the bars are simply there', async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    await add(28, 4);
    jest.mocked(withDelay).mockClear();
    await open();
    expect(bar('bar-2026-12-28-healthy')).toBeTruthy();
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
    expect(screen.getByText('No stools logged this week yet.')).toBeTruthy();
  });
});

it('TC-FR15-18 a slow, outdated read never replaces the newer one', async () => {
  const id = await add(28, 4);
  await open();
  const target = db() as unknown as { getAllAsync: (sql: string, args: unknown[]) => Promise<unknown> };
  const real = target.getAllAsync.bind(target);
  let finish = () => {};
  target.getAllAsync = async (sql, args) => {
    const rows = await real(sql, args); // read before the undo below, but given back after it
    if (sql === SQL.stoolFacts) await new Promise<void>((done) => (finish = done));
    return rows;
  };
  await act(async () => mockState.focus());
  target.getAllAsync = real;
  await softDeleteStool(db(), id);
  await act(async () => mockState.focus());
  expect(await screen.findByText('No stools logged this week yet.')).toBeTruthy();
  await act(async () => finish());
  expect(screen.getByText('No stools logged this week yet.')).toBeTruthy();
});

describe('The numbers and the pattern', () => {
  it('TC-FR15-13 Week and Month are half the width each', async () => {
    await open();
    for (const name of ['Week', 'Month']) expect(StyleSheet.flatten(screen.getByRole('radio', { name }).props.style)).toMatchObject({ flex: 1 });
  });

  it('TC-FR15-21 with large text on a small phone, each number has its own line', async () => {
    const direction = () => StyleSheet.flatten(screen.getByTestId('insight-numbers').props.style).flexDirection;
    setFontScale(1, 360);
    await open();
    expect(direction()).toBe('row');
    await act(async () => setFontScale(2, 360));
    expect(direction()).toBeUndefined();
  });

  it('TC-FR16-04 the sentence for loose stools, with both counts', async () => {
    // A lunch every fourth day and a stool the next morning: dairy then type 6, fruit then type 4.
    for (let i = 0; i < 10; i++) {
      const dairy = i < 6;
      await insertMeal(db(), { mealType: 'lunch', tags: [dairy ? 'dairy' : 'fruit'], description: null, loggedAt: new Date(2026, 9, 20 + i * 4, 12) });
      await insertStool(db(), { passed: true, bristolType: dairy ? 6 : 4, loggedAt: new Date(2026, 9, 21 + i * 4, 10), symptoms: NO_SYMPTOMS });
    }
    await insertMeal(db(), { mealType: 'lunch', tags: ['fruit'], description: null, loggedAt: new Date(2026, 11, 20, 12) });
    await insertStool(db(), { passed: true, bristolType: 4, loggedAt: new Date(2026, 11, 21, 10), symptoms: NO_SYMPTOMS });
    await open();
    expect(screen.getByText('6 of 6 stools after meals tagged “Dairy” were type 6 or 7, and so were 0 of your 5 others.')).toBeTruthy();
  });

  const reflux = (day: number, severity: 0 | 3) => insertReflux(db(), { severity, tags: [], loggedAt: new Date(2026, 11, day, 14) });
  const sleep = (day: number, sleepHours: number) =>
    saveCheckIn(db(), { mood: 4, stress: null, movement: null, sleepHours, loggedAt: new Date(2026, 11, day, 9) });

  it('TC-FR15-21 heartburn days and average sleep follow Week and Month', async () => {
    await reflux(1, 3);
    await reflux(28, 3);
    await reflux(29, 0);
    await sleep(1, 4);
    await sleep(28, 7);
    await sleep(29, 7.5);
    await open();
    expect(screen.getByLabelText('Heartburn, 1 day')).toBeTruthy();
    expect(screen.getByLabelText('Average sleep, 7.3 hours')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Month' }));
    expect(screen.getByLabelText('Heartburn, 2 days')).toBeTruthy();
    expect(screen.getByLabelText('Average sleep, 6.2 hours')).toBeTruthy();
  });

  it("TC-FR16-04 Gus's pattern gives both counts, and opens those meals; the fake data shows one", async () => {
    await seedDevData(db());
    await open();
    expect(screen.getByRole('header', { name: 'Gus spotted a pattern' })).toBeTruthy();
    expect(screen.getByText('You had heartburn after 6 of 7 meals tagged “Dairy”, and after 1 of your 6 other meals.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'See those meals' }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/pattern-meals', params: { tag: 'dairy' } });
    // The design's coral area, from edge to edge.
    expect(StyleSheet.flatten(screen.getByTestId('pattern-card').props.style)).toMatchObject({
      backgroundColor: palettes.light.topMeal,
      marginHorizontal: -24,
    });
  });

  it('TC-FR16-04 enough meals but no difference: nothing stands out, and no button', async () => {
    for (let day = 1; day <= 12; day++) {
      await insertMeal(db(), { mealType: 'lunch', tags: [day % 2 ? 'dairy' : 'fruit'], description: null, loggedAt: new Date(2026, 11, day, 12) });
      await reflux(day, 0);
    }
    await open();
    expect(screen.getByText(/Nothing stands out so far/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'See those meals' })).toBeNull();
  });

  it('TC-FR16-04 fake data never changes a check-in that is already there', async () => {
    await sleep(30, 3);
    await seedDevData(db());
    const rows = mockState.db!.raw.prepare("SELECT sleep_hours FROM check_in_log WHERE logged_at LIKE '2026-12-30%'").all();
    expect(rows).toEqual([{ sleep_hours: 3 }]);
  });
});

it('TC-FR15-15 a failed read says so, the badges still show, and Try again works', async () => {
  await add(28, 4);
  const target = db() as unknown as { getAllAsync: (sql: string, ...rest: unknown[]) => Promise<unknown> };
  const real = target.getAllAsync;
  target.getAllAsync = (sql, ...rest) =>
    sql === SQL.stoolFacts ? Promise.reject(new Error('disk I/O error')) : real.call(target, sql, ...rest);
  await render(<InsightsScreen />);
  expect(await screen.findByText("Couldn't load your insights.")).toBeTruthy();
  expect(screen.queryByTestId('stool-chart')).toBeNull();
  expect(await screen.findByLabelText(/^First log, earned/)).toBeTruthy();
  target.getAllAsync = real;
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('1 healthy day out of 1')).toBeTruthy();
  expect(screen.queryByText("Couldn't load your insights.")).toBeNull();
});
