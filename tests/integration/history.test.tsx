// =============================================================================
// Integration test: the History tab (Stage 9a, FR-29 #63)
// -----------------------------------------------------------------------------
// The real screen and real SQL on an in-memory SQLite. Only navigation and the
// database hook are faked. The clock is fixed: Thursday 31 December 2026, noon.
// =============================================================================
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AppState, Dimensions, StyleSheet } from 'react-native';

import HistoryScreen from '@/app/(tabs)/history';
import TodayScreen from '@/app/(tabs)/index';
import CheckInScreen from '@/app/check-in';
import LogStoolScreen from '@/app/log-stool';
import { SQL } from '@/db/queries';
import { offsetMinutesAt } from '@/lib/localDay';
import { touchTarget } from '@/theme';
import { createTestDb, type TestDb } from '@/tests/helpers/nodeSqliteDb';

const mockState: { db: TestDb | null; params: Record<string, string> } = { db: null, params: {} };
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockState.db!.asExpo }));
jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react') as typeof import('react');
  return {
    router: { push: jest.fn(), back: jest.fn(), replace: jest.fn() },
    useLocalSearchParams: () => mockState.params,
    usePreventRemove: () => () => {},
    useFocusEffect: (effect: () => void) => React.useEffect(effect, [effect]),
  };
});
jest.mock('@/db/key', () => ({ DB_KEY_PATTERN: /^[0-9a-f]{64}$/, getOrCreateDbKey: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'unused' }));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { router } = require('expo-router') as { router: { push: jest.Mock; back: jest.Mock } };

const NOON = new Date(2026, 11, 31, 12, 0);
let n = 0;
/** Adds a row at a local time in December 2026 (or `month`, 1 to 12). */
function add(table: string, columns: string, values: string, day: number, hour = 9, month = 12) {
  const at = new Date(2026, month - 1, day, hour);
  const iso = at.toISOString();
  const id = `row-${++n}`;
  mockState
    .db!.raw.prepare(
      `INSERT INTO ${table} (id, logged_at, created_at, updated_at, utc_offset_min, ${columns}) VALUES (?, ?, ?, ?, ?, ${values})`,
    )
    .run(id, iso, iso, iso, offsetMinutesAt(at));
  return id;
}
const stool = (type: number, day: number, hour?: number, month?: number) =>
  add('stool_log', 'passed, bristol_type', `1, ${type}`, day, hour, month);
const water = (day: number) => add('water_log', 'amount_ml', '250', day);
const press = (name: string | RegExp, role: 'button' | 'radio' = 'button') =>
  fireEvent.press(screen.getByRole(role, { name }));
/** A row of the day's log, by what TalkBack reads: "09:30, Type 4: Smooth and soft". A tap shows its Edit and Delete. */
const logRow = (title: string) => new RegExp(`^\\d\\d:\\d\\d.*${title}`);
const openRow = async (title: string) => fireEvent.press(await screen.findByRole('button', { name: logRow(title) }));
const day = (name: RegExp) => screen.getByRole('button', { name });

/** Makes reads fail when their SQL is this one. */
function failRead(method: 'getAllAsync' | 'getFirstAsync', sql: string) {
  const db = mockState.db!.asExpo as unknown as Record<string, (s: string, p?: unknown) => Promise<unknown>>;
  const real = db[method];
  db[method] = (s, p) => (s === sql ? Promise.reject(new Error('broken')) : real(s, p));
  return () => {
    db[method] = real;
  };
}

beforeEach(() => {
  jest.useFakeTimers({ now: NOON, doNotFake: ['setImmediate', 'queueMicrotask', 'nextTick'] });
  mockState.db = createTestDb();
  mockState.params = {};
  router.back.mockClear();
  router.push.mockClear();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('History', () => {
  it('TC-FR29-20 each day has the colour of its stools: one stripe per kind, a sign for hard and loose, a dot for other logs only', async () => {
    stool(4, 28);
    stool(1, 29);
    stool(6, 29);
    water(30);
    add('stool_log', 'passed, bristol_type', '0, NULL', 31); // tried, nothing passed
    await render(<HistoryScreen />);
    await screen.findByText('Tried, nothing passed');
    const shown = (id: string) => screen.queryByTestId(id, { includeHiddenElements: true }) !== null;
    const colours = (d: number) => ['hard', 'healthy', 'loose'].filter((r) => shown(`day-2026-12-${d}-${r}`));
    const signs = (d: number) => ['hard', 'loose', 'other'].filter((r) => shown(`sign-2026-12-${d}-${r}`));
    expect([28, 29, 30, 31].map(colours)).toEqual([['healthy'], ['hard', 'loose'], [], []]);
    expect([28, 29, 30, 31].map(signs)).toEqual([[], ['hard', 'loose'], ['other'], ['other']]);
    // TalkBack hears the same.
    expect(day(/^Monday 28 December, healthy stool logged$/)).toBeTruthy();
    expect(day(/^Tuesday 29 December, constipated and loose stools logged$/)).toBeTruthy();
    expect(day(/^Thursday 31 December, today, tried, nothing passed logged$/)).toBeTruthy();
  });

  it('TC-FR29-03 opens on this week with today chosen, its entries and one line for water', async () => {
    stool(4, 31);
    water(31);
    water(31);
    stool(3, 30);
    await render(<HistoryScreen />);
    expect(await screen.findByLabelText(logRow('Type 4:'))).toBeTruthy();
    expect(screen.queryByLabelText(logRow('Type 3:'))).toBeNull();
    expect(screen.getByRole('header', { name: 'December' })).toBeTruthy();
    expect(screen.getByText('28 Dec to 3 Jan')).toBeTruthy();
    expect(screen.getByText('2 glasses of water')).toBeTruthy();
    expect(day(/^Thursday 31 December, today, healthy stool, water logged$/)).toBeSelected();
    expect(screen.queryByRole('button', { name: 'Back to today' })).toBeNull();
  });

  it('TC-FR29-04 a tapped day shows only its own entries; Back to today returns', async () => {
    stool(4, 31);
    stool(3, 30);
    await render(<HistoryScreen />);
    await screen.findByLabelText(logRow('Type 4:'));
    await press(/^Wednesday 30 December/);
    expect(await screen.findByLabelText(logRow('Type 3:'))).toBeTruthy();
    expect(screen.queryByLabelText(logRow('Type 4:'))).toBeNull();
    expect(screen.getByText('Yesterday')).toBeTruthy();
    await press('Back to today');
    expect(await screen.findByLabelText(logRow('Type 4:'))).toBeTruthy();
  });

  it('TC-FR29-04 days to come cannot be tapped, and there is no next week', async () => {
    await render(<HistoryScreen />);
    await screen.findByText('Nothing logged yet today.');
    expect(day(/^Friday 1 January 2027$/)).toBeDisabled();
    expect(day(/^Next week$/)).toBeDisabled();
  });

  it('TC-FR29-04 Month, then back a month: the same day there, in its colour', async () => {
    stool(5, 30, 9, 11);
    await render(<HistoryScreen />);
    await screen.findByText('Nothing logged yet today.');
    await press('Month', 'radio');
    expect(screen.queryByText('28 Dec to 3 Jan')).toBeNull();
    await press('Previous month');
    expect(await screen.findByText('November')).toBeTruthy(); // the title alone, its year under it
    expect(screen.getByText('2026')).toBeTruthy();
    expect(await screen.findByLabelText(logRow('Type 5:'))).toBeTruthy(); // 31 Dec becomes 30 Nov
    expect(screen.getByTestId('day-2026-11-30-loose', { includeHiddenElements: true })).toBeTruthy();
    expect(day(/^Next month$/)).toBeEnabled();
  });

  it('TC-FR29-04 an empty past day says so, but not when it had water', async () => {
    water(29);
    await render(<HistoryScreen />);
    await screen.findByText('Nothing logged yet today.');
    await press(/^Wednesday 30 December/);
    expect(await screen.findByText('Nothing was logged on this day.')).toBeTruthy();
    await press(/^Tuesday 29 December/);
    expect(await screen.findByText('1 glass of water')).toBeTruthy();
    expect(screen.queryByText('Nothing was logged on this day.')).toBeNull();
  });

  it('TC-FR29-05 Edit opens that entry; Delete asks, hides it and clears its colour', async () => {
    const id = stool(3, 30);
    await render(<HistoryScreen />);
    await screen.findByText('Nothing logged yet today.');
    await press(/^Wednesday 30 December/);
    await screen.findByLabelText(logRow('Type 3:'));
    await openRow('Type 3:');
    await press(/^Edit /);
    expect(router.push).toHaveBeenCalledWith({ pathname: '/log-stool', params: { editId: id } });
    await press(/^Delete /);
    await press('Delete');
    expect(await screen.findByText('Nothing was logged on this day.')).toBeTruthy();
    expect(day(/^Wednesday 30 December, nothing logged$/)).toBeTruthy();
    const row = mockState.db!.raw.prepare('SELECT deleted_at FROM stool_log WHERE id = ?').get(id);
    expect(row!.deleted_at).not.toBeNull(); // hidden, not erased
  });

  it('TC-FR29-06 a failed read says so, never "nothing logged", and Try again works', async () => {
    stool(4, 31);
    const repair = failRead('getAllAsync', SQL.listStoolsForDay);
    await render(<HistoryScreen />);
    expect(await screen.findByText("Couldn't load this day's log.")).toBeTruthy();
    expect(screen.queryByText('Nothing logged yet today.')).toBeNull();
    repair();
    await press('Try again');
    expect(await screen.findByLabelText(logRow('Type 4:'))).toBeTruthy();
  });

  it('TC-FR29-06 water or colours that fail leave the entries showing', async () => {
    stool(4, 31);
    failRead('getFirstAsync', SQL.waterTotalForDay);
    failRead('getAllAsync', SQL.dayMarks);
    await render(<HistoryScreen />);
    expect(await screen.findByLabelText(logRow('Type 4:'))).toBeTruthy();
    expect(screen.getByText("Couldn't load this day's water.")).toBeTruthy();
    expect(screen.getByText("Couldn't load the calendar's colours.")).toBeTruthy();
    // TalkBack isn't told "nothing logged" about days we couldn't read.
    expect(day(/^Thursday 31 December, today$/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /nothing logged/ })).toBeNull();
  });

  it('TC-FR29-07 a slow read for an earlier tap never replaces the newer day', async () => {
    stool(3, 30);
    stool(2, 29);
    await render(<HistoryScreen />);
    await screen.findByText('Nothing logged yet today.');
    // Hold back only the 30th's list.
    const db = mockState.db!.asExpo as unknown as { getAllAsync: (s: string, p: unknown[]) => Promise<unknown> };
    const real = db.getAllAsync;
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    db.getAllAsync = async (s, p) => {
      if (s === SQL.listStoolsForDay && p[2] === '2026-12-30') await gate;
      return real(s, p);
    };
    await press(/^Wednesday 30 December/);
    await press(/^Tuesday 29 December/);
    expect(await screen.findByLabelText(logRow('Type 2:'))).toBeTruthy();
    await act(async () => release());
    expect(screen.getByLabelText(logRow('Type 2:'))).toBeTruthy();
    expect(screen.queryByLabelText(logRow('Type 3:'))).toBeNull();
  });

  it.each([
    ['another day', () => press(/^Tuesday 29 December/), 'Lumpy sausage', 'day-2026-12-29-hard'],
    ['Month', () => press('Month', 'radio'), 'December', 'day-2026-12-05-hard'],
  ])('TC-FR29-07 a delete that finishes after choosing %s leaves that on screen', async (_name, choose, shown, colour) => {
    stool(3, 30);
    stool(2, 29);
    stool(1, 5);
    await render(<HistoryScreen />);
    await screen.findByText('Nothing logged yet today.');
    await press(/^Wednesday 30 December/);
    await screen.findByLabelText(logRow('Type 3:'));
    // Hold back the delete's write.
    const db = mockState.db!.asExpo as unknown as { runAsync: (s: string, p: unknown[]) => Promise<unknown> };
    const real = db.runAsync;
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    db.runAsync = async (s, p) => {
      await gate;
      return real(s, p);
    };
    await openRow('Type 3:');
    await press(/^Delete /);
    const confirm = screen.getByRole('button', { name: 'Delete' });
    // Not awaited to the end: the delete is still waiting at the gate.
    await act(async () => {
      confirm.props.onClick({ stopPropagation: () => {}, preventDefault: () => {} });
    });
    await choose();
    await screen.findByTestId(colour, { includeHiddenElements: true });
    await screen.findByText(shown);
    await act(async () => release());
    await waitFor(() => expect(screen.queryByTestId('day-2026-12-30-healthy', { includeHiddenElements: true })).toBeNull());
    expect(screen.getByText(shown)).toBeTruthy();
    expect(screen.getByTestId(colour, { includeHiddenElements: true })).toBeTruthy();
  });

  it('TC-FR29-05 deleting the middle of a 3-day streak: Today then shows 1 day and 20 XP', async () => {
    for (const d of [29, 30, 31]) stool(4, d);
    await render(<HistoryScreen />);
    await screen.findByLabelText(logRow('Type 4:'));
    await press(/^Wednesday 30 December/);
    await screen.findByText('Yesterday');
    await screen.findByLabelText(logRow('Type 4:'));
    await openRow('Type 4:');
    await press(/^Delete /);
    await press('Delete');
    await screen.findByText('Nothing was logged on this day.');
    await screen.unmount();
    await render(<TodayScreen />);
    expect(await screen.findByLabelText('Streak, 1 day')).toBeTruthy();
    expect(screen.getByLabelText('XP, 20')).toBeTruthy();
  });

  it('TC-FR29-05 an edited old entry stays on its own day', async () => {
    const id = stool(3, 30);
    mockState.params = { editId: id };
    await render(<LogStoolScreen />);
    await waitFor(() => expect(screen.getByRole('radio', { name: /^Type 3/ })).toBeChecked());
    await press(/^Type 6/, 'radio');
    await press(/^Save/);
    await waitFor(() => expect(router.back).toHaveBeenCalled());
    await screen.unmount();
    await render(<HistoryScreen />);
    await screen.findByText('Nothing logged yet today.');
    await press(/^Wednesday 30 December/);
    expect(await screen.findByLabelText(logRow('Type 6:'))).toBeTruthy();
  });

  it.each([
    [28, 'Monday 28 December', 'Moved that day?', 'Sleep the night before'],
    [31, null, 'Moved today?', 'Sleep last night'],
  ])('TC-FR29-09 editing the check-in of the %sth: the questions fit its day', async (d, heading, moved, sleep) => {
    mockState.params = { editId: add('check_in_log', 'mood', '3', d) };
    await render(<CheckInScreen />);
    expect(await screen.findByText(moved)).toBeTruthy();
    expect(screen.getByText(sleep)).toBeTruthy();
    if (heading) expect(screen.getByText(heading)).toBeTruthy();
  });

  // BVA around 348dp, where seven 44dp buttons just fit inside the normal edges.
  it.each([320, 347, 348, 360, 412])('TC-FR29-11 on a %s dp wide phone every day is at least 44 wide', async (width) => {
    const window = Dimensions.get('window');
    Dimensions.set({ window: { ...window, width } });
    try {
      await render(<HistoryScreen />);
      await screen.findByText('Nothing logged yet today.');
      // The room the grid gets: the phone, less every side padding and margin around it.
      let edges = 0;
      let box: ReturnType<typeof screen.getByTestId> | null = screen.getByTestId('calendar-grid');
      for (; box; box = box.parent) {
        const style = StyleSheet.flatten([box.props.style, box.props.contentContainerStyle]);
        edges += Number(style?.paddingHorizontal ?? 0) + Number(style?.marginHorizontal ?? 0);
      }
      expect(edges).toBeGreaterThanOrEqual(0); // never past the phone's edge
      expect((width - 2 * edges) / 7).toBeGreaterThanOrEqual(touchTarget);
      expect(StyleSheet.flatten(day(/today/).props.style)).toMatchObject({ flex: 1 }); // seven equal shares
    } finally {
      await act(async () => Dimensions.set({ window }));
    }
  });

  it('TC-FR29-07 left open, today moves on at midnight, and again the next night', async () => {
    await render(<HistoryScreen />);
    await screen.findByText('Nothing logged yet today.');
    await act(async () => void jest.advanceTimersByTime(12 * 3_600_000 - 1)); // 1 ms before
    expect(day(/^Thursday 31 December, today/)).toBeSelected();
    await act(async () => void jest.advanceTimersByTime(1));
    expect(day(/^Friday 1 January, today/)).toBeSelected();
    await act(async () => void jest.advanceTimersByTime(24 * 3_600_000));
    expect(day(/^Saturday 2 January, today/)).toBeSelected();
  });

  it('TC-FR29-07 still moves on at midnight when the phone slept earlier in the evening', async () => {
    let wake: (state: 'active') => void = () => {};
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      wake = listener as typeof wake;
      return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>;
    });
    jest.setSystemTime(new Date(2026, 11, 31, 22, 0));
    await render(<HistoryScreen />);
    await screen.findByText('Nothing logged yet today.');
    jest.setSystemTime(new Date(2026, 11, 31, 23, 0)); // asleep: the clock moves, the timers don't
    await act(async () => wake('active'));
    await act(async () => void jest.advanceTimersByTime(3_600_000));
    expect(day(/^Friday 1 January, today/)).toBeSelected();
  });

  it('TC-FR29-07 after midnight, back from the background, today moves on', async () => {
    let wake: (state: 'active') => void = () => {};
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      wake = listener as typeof wake;
      return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>;
    });
    await render(<HistoryScreen />);
    await screen.findByText('Nothing logged yet today.');
    jest.setSystemTime(new Date(2027, 0, 1, 0, 1));
    await act(async () => wake('active'));
    await waitFor(() => expect(day(/^Friday 1 January, today/)).toBeSelected());
  });
});

it('TC-FR15-13 the Week/Month switch here stays as wide as its words (Insights has it wide)', async () => {
  await render(<HistoryScreen />);
  const week = await screen.findByRole('radio', { name: 'Week' });
  expect((StyleSheet.flatten(week.props.style) as { flex?: number }).flex).toBeUndefined();
});
