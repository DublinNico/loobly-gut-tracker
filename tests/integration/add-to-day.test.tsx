// =============================================================================
// Integration test: "+ Add to this day" (Stage 9b, FR-29 #63)
// -----------------------------------------------------------------------------
// The real screens and real SQL on an in-memory SQLite. Faked: navigation, the
// database hook and the phone's clock dialog. Now is Thursday 31 December 2026,
// 12:00; most entries are added to Wednesday the 30th.
// =============================================================================
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ComponentType } from 'react';

import HistoryScreen from '@/app/(tabs)/history';
import TodayScreen from '@/app/(tabs)/index';
import CheckInScreen, { DAY_NOT_STARTED } from '@/app/check-in';
import LogMealScreen from '@/app/log-meal';
import LogRefluxScreen from '@/app/log-reflux';
import LogStoolScreen from '@/app/log-stool';
import SavedScreen from '@/app/saved';
import { FUTURE_TIME } from '@/hooks/useEntryTime';
import { localDay, offsetMinutesAt } from '@/lib/localDay';
import { createTestDb, type TestDb } from '@/tests/helpers/nodeSqliteDb';

type Params = Record<string, string>;
const mockState: { db: TestDb | null; params: Params; guarded: boolean } = { db: null, params: {}, guarded: false };
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockState.db!.asExpo }));
jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react') as typeof import('react');
  return {
    router: { push: jest.fn(), back: jest.fn(), replace: jest.fn() },
    useLocalSearchParams: () => mockState.params,
    useFocusEffect: (effect: () => void) => React.useEffect(effect, [effect]),
    usePreventRemove: (on: boolean) => {
      mockState.guarded = on;
      return () => {};
    },
    Redirect: () => null,
  };
});
type ClockOptions = { value: Date; is24Hour: boolean; onValueChange: (event: unknown, date: Date) => void };
const mockOpenClock = jest.fn<(options: ClockOptions) => void>();
jest.mock('@react-native-community/datetimepicker', () => ({
  DateTimePickerAndroid: { open: (options: ClockOptions) => mockOpenClock(options) },
}));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success' },
}));
jest.mock('@/db/key', () => ({ DB_KEY_PATTERN: /^[0-9a-f]{64}$/, getOrCreateDbKey: jest.fn() }));
let mockUuid = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${++mockUuid}` }));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { router } = require('expo-router') as { router: Record<'push' | 'back' | 'replace', jest.Mock> };

// ---- Helpers ------------------------------------------------------------------
const YESTERDAY = '2026-12-30';
const press = (name: string | RegExp, role: 'button' | 'radio' | 'checkbox' = 'button') =>
  fireEvent.press(screen.getByRole(role, { name }));
async function open(Screen: ComponentType, params: Params = {}) {
  mockState.params = params;
  await render(<Screen />);
}
/** Opens the clock and taps OK on this time. */
async function chooseTime(hour: number, minute: number) {
  mockOpenClock.mockClear();
  await press(/choose a time$|change the time$/);
  const { onValueChange } = mockOpenClock.mock.calls[0][0];
  await act(async () => onValueChange({}, new Date(2024, 0, 15, hour, minute)));
}
type Row = { id: string; logged_at: string; utc_offset_min: number; created_at: string; deleted_at: string | null };
const rows = (table: string) => mockState.db!.raw.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all() as Row[];
/** Where a saved row is on the user's own calendar and clock. */
function whenOf(row: Row) {
  const at = new Date(row.logged_at);
  expect(row.utc_offset_min).toBe(offsetMinutesAt(at));
  return [localDay(row.logged_at, row.utc_offset_min), at.getHours(), at.getMinutes()];
}
/** The params of the last move to another screen. */
const sentParams = () => (router.replace.mock.calls.at(-1)![0] as { params: Params }).params;
function add(table: string, columns: string, values: string, day: number, hour = 9) {
  const at = new Date(2026, 11, day, hour);
  const iso = at.toISOString();
  const id = `row-${++mockUuid}`;
  mockState
    .db!.raw.prepare(
      `INSERT INTO ${table} (id, logged_at, created_at, updated_at, utc_offset_min, ${columns}) VALUES (?, ?, ?, ?, ?, ${values})`,
    )
    .run(id, iso, iso, iso, offsetMinutesAt(at));
  return id;
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 31, 12, 0), doNotFake: ['setImmediate', 'queueMicrotask', 'nextTick'] });
  mockState.db = createTestDb();
  mockState.params = {};
  for (const fn of Object.values(router)) fn.mockClear();
});
afterEach(() => {
  jest.useRealTimers();
});

describe('The button in History', () => {
  it.each([
    ['Add a stool', '/log-stool'],
    ['Add a meal', '/log-meal'],
    ['Add heartburn', '/log-reflux'],
    ['Mood check-in', '/check-in'],
  ])('TC-FR29-13 "%s" opens %s for the chosen day', async (tile, pathname) => {
    await open(HistoryScreen);
    await screen.findByText('Nothing logged yet today.');
    await press(/^Wednesday 30 December/);
    await press('Add to this day, Yesterday');
    expect(screen.getByText('It will be added to yesterday.')).toBeTruthy();
    await press(tile);
    expect(router.push).toHaveBeenCalledWith({ pathname, params: { day: YESTERDAY } });
    expect(screen.queryByText('What did you forget?')).toBeNull();
  });

  it('TC-FR29-13 Cancel closes it and opens nothing', async () => {
    await open(HistoryScreen);
    await screen.findByText('Nothing logged yet today.');
    await press('Add to this day, Today');
    await press('Cancel');
    expect(screen.queryByText('What did you forget?')).toBeNull();
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe('Saving on a past day', () => {
  it('TC-FR29-14 a stool waits for its time, then lands on that day at that time', async () => {
    await open(LogStoolScreen, { day: YESTERDAY });
    expect(screen.getByText('Yesterday')).toBeTruthy();
    await press(/^Type 4/, 'radio');
    expect(screen.getByRole('button', { name: 'Save, choose a time first' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Tried, nothing passed, choose a time first' })).toBeDisabled();
    await chooseTime(8, 5);
    expect(screen.getByText('08:05')).toBeTruthy();
    await press('Save');
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const [row] = rows('stool_log');
    expect(whenOf(row)).toEqual([YESTERDAY, 8, 5]);
    expect(row.created_at).toBe(new Date().toISOString()); // typed in now
    expect(sentParams()).toEqual({ id: row.id, day: YESTERDAY, time: '08:05' });
  });

  it('TC-FR29-14 "Tried, nothing passed" and "No heartburn" use the time too', async () => {
    await open(LogStoolScreen, { day: YESTERDAY });
    await chooseTime(0, 0);
    await press('TRIED, NOTHING PASSED');
    await waitFor(() => expect(rows('stool_log')).toHaveLength(1));
    expect(whenOf(rows('stool_log')[0])).toEqual([YESTERDAY, 0, 0]);
    await screen.unmount();
    await open(LogRefluxScreen, { day: YESTERDAY });
    expect(screen.getByRole('button', { name: 'No heartburn, choose a time first' })).toBeDisabled();
    await chooseTime(23, 59);
    await press('No heartburn');
    await waitFor(() => expect(rows('reflux_log')).toHaveLength(1));
    expect(whenOf(rows('reflux_log')[0])).toEqual([YESTERDAY, 23, 59]);
  });

  it('TC-FR29-14 heartburn with a red flag still sends the GP card flag', async () => {
    await open(LogRefluxScreen, { day: YESTERDAY });
    await chooseTime(21, 30);
    await press(/Bad/, 'radio');
    await press('Trouble swallowing', 'checkbox');
    await press('Save');
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    expect(whenOf(rows('reflux_log')[0])).toEqual([YESTERDAY, 21, 30]);
    expect(sentParams()).toMatchObject({ redFlag: '1', day: YESTERDAY, time: '21:30' });
  });

  it('TC-FR29-14 a meal, and LOG IT on a past meal, which also asks for the time first', async () => {
    const old = add('meal_log', 'meal_type, description', "'lunch', 'Soup'", 20);
    mockState.db!.raw.prepare("INSERT INTO meal_tag (meal_id, tag) VALUES (?, 'dairy')").run(old);
    await open(LogMealScreen, { day: YESTERDAY });
    await screen.findByText('Recent meals');
    const logIt = screen.getByText('LOG IT');
    await fireEvent.press(logIt);
    expect(await screen.findByText('Choose a time first.')).toBeTruthy();
    expect(rows('meal_log')).toHaveLength(1);
    await chooseTime(13, 15);
    expect(screen.queryByText('Choose a time first.')).toBeNull();
    await fireEvent.press(logIt);
    await waitFor(() => expect(rows('meal_log')).toHaveLength(2));
    expect(whenOf(rows('meal_log')[1])).toEqual([YESTERDAY, 13, 15]);
    expect(rows('meal_log')[1].created_at).toBe(new Date().toISOString());
  });

  it('TC-FR29-14 a time that has not happened yet is refused, and the last good one stays', async () => {
    await open(LogStoolScreen, { day: '2026-12-31' });
    await chooseTime(12, 1);
    expect(screen.getByText(FUTURE_TIME)).toBeTruthy();
    expect(screen.getByText('Choose a time')).toBeTruthy();
    await chooseTime(12, 0);
    expect(screen.queryByText(FUTURE_TIME)).toBeNull();
    await chooseTime(18, 0);
    expect(screen.getByText('12:00')).toBeTruthy();
  });

  it.each([
    ['SAVE (stool)', 'stool_log', LogStoolScreen, /^Type 4/, 'Save'],
    ['TRIED, NOTHING PASSED', 'stool_log', LogStoolScreen, null, 'TRIED, NOTHING PASSED'],
    ['SAVE (heartburn)', 'reflux_log', LogRefluxScreen, /Bad/, 'Save'],
    ['NO HEARTBURN', 'reflux_log', LogRefluxScreen, null, 'No heartburn'],
    ['SAVE MEAL', 'meal_log', LogMealScreen, 'Lunch', 'Save meal'],
    ['LOG IT', 'meal_log', LogMealScreen, null, /Soup/],
  ] as const)('TC-FR29-14 %s: if the clock went back after the time was chosen, it asks again and saves nothing', async (name, table, Form, choice, button) => {
    if (table === 'meal_log') {
      const old = add('meal_log', 'meal_type, description', "'lunch', 'Soup'", 20);
      mockState.db!.raw.prepare("INSERT INTO meal_tag (meal_id, tag) VALUES (?, 'dairy')").run(old);
    }
    const before = rows(table).length;
    await open(Form, { day: '2026-12-31' });
    if (table === 'meal_log') await screen.findByText('Recent meals');
    await chooseTime(11, 30);
    if (choice) await press(choice, 'radio');
    if (name === 'SAVE MEAL') await press('None of these', 'checkbox');
    jest.setSystemTime(new Date(2026, 11, 31, 7, 0)); // e.g. a flight west
    if (name === 'LOG IT') await fireEvent.press(screen.getByText('LOG IT'));
    else await press(button);
    expect(await screen.findByText(FUTURE_TIME)).toBeTruthy();
    expect(screen.getByText('Choose a time')).toBeTruthy();
    expect(rows(table)).toHaveLength(before);
    if (choice) expect(screen.getByRole('radio', { name: choice })).toBeChecked(); // the answers stay
    await chooseTime(6, 45);
    if (name === 'LOG IT') await fireEvent.press(screen.getByText('LOG IT'));
    else await press(button);
    await waitFor(() => expect(rows(table)).toHaveLength(before + 1));
    expect(whenOf(rows(table).at(-1)!)).toEqual(['2026-12-31', 6, 45]);
  });

  it('TC-FR29-14 a chosen time counts as something to lose; a fresh form does not', async () => {
    await open(LogStoolScreen, { day: YESTERDAY });
    expect(mockState.guarded).toBe(false);
    await chooseTime(8, 0);
    expect(mockState.guarded).toBe(true);
  });

  it.each([[{}], [{ day: '2027-01-01' }], [{ day: 'nonsense' }]])(
    'TC-FR29-14 opened with %j it is an ordinary log: no time asked, saved as now',
    async (params: Params) => {
      await open(LogStoolScreen, params);
      expect(screen.queryByText('When was it?')).toBeNull();
      await press(/^Type 4/, 'radio');
      await press('Save');
      await waitFor(() => expect(rows('stool_log')).toHaveLength(1));
      expect(rows('stool_log')[0].logged_at).toBe(new Date().toISOString());
      expect(sentParams()).toEqual({ id: rows('stool_log')[0].id });
    },
  );
});

describe('Undo', () => {
  it.each([
    ['stool', 'stool_log', 'passed, bristol_type', '1, 4', /^Type 4/, 'Save', LogStoolScreen],
    ['meal', 'meal_log', 'meal_type', "'lunch'", 'Lunch', 'Save meal', LogMealScreen],
    ['reflux', 'reflux_log', 'severity', '4', /Bad/, 'Save', LogRefluxScreen],
    ['checkin', 'check_in_log', 'mood', '4', 'Good', /^Done/, CheckInScreen],
  ] as const)('TC-FR29-15 Undo on Saved (%s) brings back the choices, the day and the time', async (kind, table, columns, values, choice, save, Form) => {
    const mood = kind === 'checkin'; // no time: one per day, at midday
    const id = add(table, columns, values, 30, mood ? 12 : 8);
    if (kind === 'meal') mockState.db!.raw.prepare("INSERT INTO meal_tag (meal_id, tag) VALUES (?, 'dairy')").run(id);
    const when: Params = mood ? { day: YESTERDAY } : { day: YESTERDAY, time: '08:00' };
    await open(SavedScreen, { id, kind, ...when });
    await press('Logged by mistake? Undo');
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const params = sentParams();
    expect(params).toEqual({ undoneId: id, ...when });
    await screen.unmount();
    await open(Form, params);
    if (!mood) expect(screen.getByText('08:00')).toBeTruthy();
    await waitFor(() => expect(screen.getByRole('radio', { name: choice })).toBeChecked());
    await press(save);
    await waitFor(() => expect(rows(table)).toHaveLength(2));
    expect(rows(table)[0].deleted_at).not.toBeNull();
    expect(whenOf(rows(table)[1])).toEqual([YESTERDAY, mood ? 12 : 8, 0]);
  });
});

describe('Mood on a past day', () => {
  it('TC-FR29-16 a new one is saved at midday of that day, with past wording', async () => {
    await open(CheckInScreen, { day: YESTERDAY });
    expect(await screen.findByText('How were you feeling?')).toBeTruthy();
    expect(screen.getByText('Yesterday')).toBeTruthy();
    expect(screen.getByText('Moved that day?')).toBeTruthy();
    await press('Meh', 'radio');
    await press(/^Done/);
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    expect(whenOf(rows('check_in_log')[0])).toEqual([YESTERDAY, 12, 0]);
    const params = sentParams();
    expect(params).toEqual({ id: rows('check_in_log')[0].id, kind: 'checkin', day: YESTERDAY });
    await screen.unmount();
    await open(SavedScreen, params);
    expect(await screen.findByText(/^Sorry that day wasn't/)).toBeTruthy();
  });

  it("TC-FR29-16 a day that has one opens it for changing: never a second, and today's is left alone", async () => {
    add('check_in_log', 'mood', '2', 30);
    add('check_in_log', 'mood', '5', 31);
    await open(CheckInScreen, { day: YESTERDAY });
    expect(await screen.findByText('Change your check-in')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Meh' })).toBeChecked();
    await press('Good', 'radio');
    await press(/^Done/);
    await waitFor(() => expect(router.back).toHaveBeenCalled());
    const moods = mockState.db!.raw.prepare('SELECT mood FROM check_in_log ORDER BY logged_at').all();
    expect(moods.map((m) => m.mood)).toEqual([4, 5]);
  });

  it.each([
    ['23:59, still that day', new Date(2026, 11, 31, 23, 59), 23, 59],
    ['00:01, when that day is over', new Date(2027, 0, 1, 0, 1), 12, 0],
  ])('TC-FR29-16 opened for today at 23:58 and done at %s, it stays on the day that was picked', async (_name, done, hour, minute) => {
    jest.setSystemTime(new Date(2026, 11, 31, 23, 58));
    await open(CheckInScreen, { day: '2026-12-31' });
    await screen.findByText('How are you feeling?');
    await press('Good', 'radio');
    jest.setSystemTime(done);
    await press(/^Done/);
    await waitFor(() => expect(rows('check_in_log')).toHaveLength(1));
    expect(whenOf(rows('check_in_log')[0])).toEqual(['2026-12-31', hour, minute]);
  });

  it('TC-FR29-16 if the phone goes back to the day before, nothing is saved in the future', async () => {
    await open(CheckInScreen, { day: '2026-12-31' });
    await screen.findByText('How are you feeling?');
    await press('Good', 'radio');
    jest.setSystemTime(new Date(2026, 11, 30, 23, 0));
    await press(/^Done/);
    expect(await screen.findByText(DAY_NOT_STARTED)).toBeTruthy();
    expect(rows('check_in_log')).toHaveLength(0);
    jest.setSystemTime(new Date(2026, 11, 31, 0, 0)); // the day has started: it works again
    await press(/^Done/);
    await waitFor(() => expect(rows('check_in_log')).toHaveLength(1));
    expect(whenOf(rows('check_in_log')[0])).toEqual(['2026-12-31', 0, 0]);
  });

  it("TC-FR29-16 today's keeps today's wording", async () => {
    await open(CheckInScreen, { day: '2026-12-31' });
    expect(await screen.findByText('How are you feeling?')).toBeTruthy();
    expect(screen.getByText('Moved today?')).toBeTruthy();
  });
});

describe('Streak and XP', () => {
  it('TC-FR29-17 filling the gap joins the streak back together', async () => {
    add('stool_log', 'passed, bristol_type', '1, 4', 29);
    add('stool_log', 'passed, bristol_type', '1, 4', 31);
    await open(TodayScreen);
    expect(await screen.findByLabelText('Streak, 1 day')).toBeTruthy();
    await screen.unmount();
    await open(LogStoolScreen, { day: YESTERDAY });
    await chooseTime(9, 0);
    await press(/^Type 4/, 'radio');
    await press('Save');
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    await screen.unmount();
    await open(TodayScreen);
    expect(await screen.findByLabelText('Streak, 3 days')).toBeTruthy();
    expect(screen.getByLabelText('XP, 30')).toBeTruthy();
  });
});
