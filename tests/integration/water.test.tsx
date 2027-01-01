// =============================================================================
// Integration test: + Glass of water on Today (Stage 7, FR-05 #9)
// -----------------------------------------------------------------------------
// The real Today screen and real SQL on an in-memory SQLite. Navigation, the
// database hook, ids and haptics are faked; writes to water_log can be held
// back (to see the screen BEFORE the save ends) or made to fail.
// =============================================================================
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import TodayScreen from '@/app/(tabs)/index';
import { useTodayWater } from '@/hooks/useTodayWater';
import { SQL, waterInsertParams } from '@/db/queries';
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

// ---- Helpers -----------------------------------------------------------------
type Row = { id: string; amount_ml: number; deleted_at: string | null };
const rows = () => mockState.db!.raw.prepare('SELECT id, amount_ml, deleted_at FROM water_log ORDER BY rowid').all() as Row[];
const live = () => rows().filter((r) => r.deleted_at === null);

/** A glass straight into the database, `hoursAgo` before now (as + Glass of water would have saved it). */
function addGlass(id: string, hoursAgo = 0) {
  const at = new Date(Date.now() - hoursAgo * 3_600_000);
  mockState.db!.raw.prepare(SQL.insertWater).run(...waterInsertParams(id, 250, at));
}

/**
 * Controls writes whose SQL contains `match`: 'hold' keeps them waiting until
 * release() runs them; 'fail' rejects them like a full disk would.
 */
function controlWrites(match: string, how: 'hold' | 'fail') {
  const db = mockState.db!.asExpo as unknown as { runAsync: (sql: string, params?: unknown[]) => Promise<unknown> };
  const real = db.runAsync.bind(db);
  const held: (() => void)[] = [];
  db.runAsync = (sql, params) => {
    if (!sql.includes(match)) return real(sql, params);
    if (how === 'fail') return Promise.reject(new Error('disk I/O error'));
    return new Promise((resolve, reject) => held.push(() => real(sql, params).then(resolve, reject)));
  };
  return {
    release: async () => {
      await act(async () => {
        for (const run of held.splice(0)) run();
      });
    },
    restore: () => {
      db.runAsync = real;
    },
  };
}

/**
 * Controls reads whose SQL contains `match`: 'fail' rejects them; 'hold'
 * runs them but holds back their answer until release(). restore() puts the
 * real reads back.
 */
function controlReads(match: string, how: 'fail' | 'hold' = 'fail') {
  const db = mockState.db!.asExpo as unknown as Record<string, (sql: string, ...rest: unknown[]) => Promise<unknown>>;
  const reals: Record<string, (sql: string, ...rest: unknown[]) => Promise<unknown>> = {};
  const held: (() => void)[] = [];
  for (const method of ['getFirstAsync', 'getAllAsync']) {
    const real = (reals[method] = db[method].bind(db));
    db[method] = (sql, ...rest) => {
      if (!sql.includes(match)) return real(sql, ...rest);
      if (how === 'fail') return Promise.reject(new Error('disk I/O error'));
      // Like a slow disk: the read runs NOW (sees the data as it is now), and
      // only its answer is held back until release().
      const answer = real(sql, ...rest);
      return new Promise((resolve, reject) => held.push(() => answer.then(resolve, reject)));
    };
  }
  return {
    release: async () => {
      await act(async () => {
        for (const run of held.splice(0)) run();
      });
    },
    restore: () => Object.assign(db, reals),
  };
}
const breakReads = (match: string) => controlReads(match, 'fail');

const waterButton = () => screen.getByRole('button', { name: /^Add a glass of water/ });
async function openToday() {
  await render(<TodayScreen />);
  await screen.findByText('Your entries for today will show here.');
}

beforeEach(() => {
  // A fixed local midday, so glasses added "hours ago" never cross midnight
  // (only the clock is fake; timers stay real). The midnight test sets its own.
  jest.useFakeTimers({
    doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'hrtime', 'performance'],
  });
  jest.setSystemTime(new Date(2026, 5, 15, 12, 0));
  mockState.db = createTestDb();
  jest.clearAllMocks();
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  mockState.db!.raw.close();
});

const announced = () => jest.mocked(AccessibilityInfo.announceForAccessibility).mock.calls.map((c) => c[0]);
const amount = () => screen.getByRole('button', { name: /^Today's water/ });
const removeRow = () => screen.queryByRole('button', { name: 'Remove the last glass of water' });
/** "Remove a glass": in the sheet behind the amount, which stays open for the next one. */
async function removeOne() {
  if (!removeRow()) await fireEvent.press(amount());
  await fireEvent.press(removeRow()!);
}

// ---- Tests -------------------------------------------------------------------
describe('+ Glass of water (Scenario 1)', () => {
  it("TC-FR05-01 shows today's total from live glasses only (not undone ones, not yesterday's)", async () => {
    addGlass('a');
    addGlass('b');
    addGlass('old', 30);
    addGlass('gone');
    mockState.db!.raw.prepare(SQL.softDeleteWater).run('x', 'x', 'gone');
    await openToday();
    expect(await screen.findByRole('button', { name: 'Add a glass of water, 2 glasses today' })).toBeTruthy();
    expect(waterButton().props.accessibilityLabel).toBe('Add a glass of water, 2 glasses today');
  });

  it('TC-FR05-01 the circle adds and says the total; the amount under it shows it against the goal', async () => {
    for (const id of ['a', 'b', 'c', 'd', 'e']) addGlass(id); // 1.25 L
    await openToday();
    expect(await screen.findByRole('button', { name: 'Add a glass of water, 5 glasses today' })).toBeTruthy();
    expect(screen.getByText('5 of 8')).toBeTruthy();
    expect(screen.getByRole('button', { name: "Today's water, 5 of 8 glasses" })).toBeTruthy();
  });

  it('TC-FR05-01 a tap adds 1 glass on screen BEFORE the save finishes, then saves one glass', async () => {
    await openToday();
    await screen.findByRole('button', { name: 'Add a glass of water, 0 glasses today' });
    const writes = controlWrites('INSERT INTO water_log', 'hold');
    await fireEvent.press(waterButton());
    expect(screen.getByRole('button', { name: 'Add a glass of water, 1 glass today' })).toBeTruthy(); // straight away
    expect(rows()).toHaveLength(0); // not saved yet
    await writes.release();
    expect(live()).toHaveLength(1);
    expect(live()[0].amount_ml).toBe(250);
  });

  it('TC-FR05-01 every tap is its own glass: three taps = 3 glasses and three rows', async () => {
    await openToday();
    await screen.findByRole('button', { name: 'Add a glass of water, 0 glasses today' });
    for (let i = 0; i < 3; i++) await fireEvent.press(waterButton());
    expect(await screen.findByRole('button', { name: 'Add a glass of water, 3 glasses today' })).toBeTruthy();
    await waitFor(() => expect(live()).toHaveLength(3));
    // No toast; TalkBack hears each glass and the new total.
    expect(screen.queryByText(/water added/)).toBeNull();
    expect(announced()).toEqual(['1 glass added. 1 glass today.', '1 glass added. 2 glasses today.', '1 glass added. 3 glasses today.']);
  });

  it('TC-FR05-05 a failed save takes the glass back off and says so', async () => {
    await openToday();
    await screen.findByRole('button', { name: 'Add a glass of water, 0 glasses today' });
    controlWrites('INSERT INTO water_log', 'fail');
    await fireEvent.press(waterButton());
    expect(await screen.findByText("Couldn't add water. Please try again.")).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add a glass of water, 0 glasses today' })).toBeTruthy();
    expect(rows()).toHaveLength(0);
  });

  it("TC-FR05-05 if today's water can't be read, it says so with Try again, and + Glass of water still works", async () => {
    addGlass('a');
    breakReads('FROM water_log');
    await openToday();
    expect(await screen.findByText("Couldn't load today's water.")).toBeTruthy();
    expect(waterButton().props.accessibilityLabel).toBe('Add a glass of water');
    await fireEvent.press(waterButton());
    await waitFor(() => expect(live()).toHaveLength(2));
  });

  it('TC-FR05-11 total not known (failed read): + saves the glass but never shows a guessed total', async () => {
    addGlass('a');
    const reads = breakReads('FROM water_log');
    await openToday();
    expect(await screen.findByText("Couldn't load today's water.")).toBeTruthy();
    await fireEvent.press(waterButton());
    await waitFor(() => expect(live()).toHaveLength(2));
    expect(screen.queryByRole('button', { name: 'Add a glass of water, 1 glass today' })).toBeNull(); // the real total is 500 ml
    await fireEvent.press(amount());
    expect(removeRow()).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    reads.restore();
    await fireEvent.press(screen.getAllByRole('button', { name: 'Try again' })[0]);
    expect(await screen.findByRole('button', { name: 'Add a glass of water, 2 glasses today' })).toBeTruthy();
  });

  it('TC-FR05-10 past 16 glasses, + asks first: "No, that\'s all" adds nothing, "Add a glass" adds one', async () => {
    for (let i = 0; i < 16; i++) addGlass(`g${i}`, 0.1);
    await openToday();
    expect(await screen.findByRole('button', { name: 'Add a glass of water, 16 glasses today' })).toBeTruthy();
    await fireEvent.press(waterButton());
    expect(screen.getByText("You've logged 16 glasses today. Add another glass?")).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: "No, that's all" }));
    expect(live()).toHaveLength(16);
    await fireEvent.press(waterButton());
    await fireEvent.press(screen.getByRole('button', { name: 'Add a glass' }));
    expect(await screen.findByRole('button', { name: 'Add a glass of water, 17 glasses today' })).toBeTruthy();
    await waitFor(() => expect(live()).toHaveLength(17));
    // 4.25 L: not a whole litre, so the next tap adds straight away.
    await fireEvent.press(waterButton());
    expect(await screen.findByRole('button', { name: 'Add a glass of water, 18 glasses today' })).toBeTruthy();
  });
});

describe('useTodayWater: reads, taps and midnight', () => {
  it('TC-FR05-11 a read that started before a tap is thrown away and read again (the tap is never lost)', async () => {
    for (let i = 0; i < 4; i++) addGlass(`g${i}`, 1);
    const { result } = await renderHook(() => useTodayWater(mockState.db!.asExpo));
    await act(() => result.current.load());
    expect(result.current.ml).toBe(1000);
    const reads = controlReads('SUM(amount_ml)', 'hold');
    let reload!: Promise<void>;
    await act(async () => {
      reload = result.current.load(); // e.g. Today comes back into view
    });
    await act(() => result.current.add()); // tapped before the read came back
    expect(result.current.ml).toBe(1250);
    reads.restore();
    await reads.release(); // the old read (1000 ml) comes back late
    await act(() => reload);
    expect(result.current.ml).toBe(1250);
    expect(live()).toHaveLength(5);
  });

  it('TC-FR05-11 after midnight, + adds to the new day\'s total, not yesterday\'s', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    jest.setSystemTime(new Date(2026, 5, 30, 23, 50)); // local 23:50
    for (let i = 0; i < 8; i++) addGlass(`y${i}`, 0.5); // 2 L yesterday evening
    const { result } = await renderHook(() => useTodayWater(mockState.db!.asExpo));
    await act(() => result.current.load());
    expect(result.current.ml).toBe(2000);
    jest.setSystemTime(new Date(2026, 6, 1, 0, 5)); // Today left open past midnight
    await act(() => result.current.add());
    expect(result.current.ml).toBe(250);
  });

  it('TC-FR05-11 fast "Remove a glass" taps are queued, none dropped (even while saves are still running)', async () => {
    await openToday();
    await screen.findByRole('button', { name: 'Add a glass of water, 0 glasses today' });
    const writes = controlWrites('INSERT INTO water_log', 'hold');
    for (let i = 0; i < 3; i++) await fireEvent.press(waterButton());
    for (let i = 0; i < 3; i++) await removeOne();
    writes.restore();
    await writes.release();
    await waitFor(() => expect(live()).toHaveLength(0));
    expect(await screen.findByRole('button', { name: 'Add a glass of water, 0 glasses today' })).toBeTruthy();
  });
});

describe('Removing water any time (the sheet under the circle)', () => {
  it('TC-FR05-09 at 0 glasses both Remove rows are off (and a long press does nothing)', async () => {
    await openToday();
    await screen.findByRole('button', { name: 'Add a glass of water, 0 glasses today' });
    expect(waterButton().props.accessibilityActions).toEqual([{ name: 'change-goal', label: 'Change your goal' }]);
    await fireEvent(waterButton(), 'longPress');
    expect(screen.queryByText("Remove all of today's water?")).toBeNull();
    await fireEvent.press(amount());
    expect(removeRow()).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Remove all water today' })).toBeDisabled();
  });

  it('TC-FR05-09 "Remove a glass" takes off the newest glass, any time (soft delete), and TalkBack hears it', async () => {
    addGlass('a', 2);
    addGlass('b', 1);
    await openToday();
    expect(await screen.findByRole('button', { name: 'Add a glass of water, 2 glasses today' })).toBeTruthy();
    await removeOne();
    expect(await screen.findByRole('button', { name: 'Add a glass of water, 1 glass today' })).toBeTruthy();
    expect(live().map((r) => r.id)).toEqual(['a']);
    expect(rows()).toHaveLength(2); // never a hard delete
    expect(announced()).toContain('1 glass removed. 1 glass today.');
  });

  it('TC-FR05-09 tapping it again and again removes one glass each time, down to 0', async () => {
    for (let i = 0; i < 4; i++) addGlass(`g${i}`, 4 - i);
    await openToday();
    expect(await screen.findByRole('button', { name: 'Add a glass of water, 4 glasses today' })).toBeTruthy();
    for (const left of ['3 glasses today', '2 glasses today', '1 glass today', '0 glasses today']) {
      await removeOne();
      expect(await screen.findByRole('button', { name: `Add a glass of water, ${left}` })).toBeTruthy();
    }
    expect(live()).toHaveLength(0);
    expect(removeRow()).toBeDisabled();
  });

  it('TC-FR05-09 a failed "Remove a glass" says so in the sheet, where TalkBack hears it', async () => {
    addGlass('g1', 1);
    await openToday();
    await screen.findByRole('button', { name: 'Add a glass of water, 1 glass today' });
    controlWrites('UPDATE water_log', 'fail');
    await removeOne();
    const words = await within(screen.getByTestId('water-sheet')).findByText(/Please try again/);
    expect(words.props.accessibilityLiveRegion).toBe('polite');
    expect(live()).toHaveLength(1);
  });

  it('TC-FR05-09 a glass, then "Remove a glass" straight away (save still running) removes that glass', async () => {
    addGlass('before', 1);
    await openToday();
    expect(await screen.findByRole('button', { name: 'Add a glass of water, 1 glass today' })).toBeTruthy();
    const writes = controlWrites('INSERT INTO water_log', 'hold');
    await fireEvent.press(waterButton());
    await removeOne(); // − waits for that save before removing
    writes.restore();
    await writes.release();
    await waitFor(() => expect(live().map((r) => r.id)).toEqual(['before']));
    expect(await screen.findByRole('button', { name: 'Add a glass of water, 1 glass today' })).toBeTruthy();
  });

  it('TC-FR05-09 long press on the circle: Remove all asks first; Keep it changes nothing; Remove all takes off all 56 glasses of today only', async () => {
    for (let i = 0; i < 56; i++) addGlass(`g${i}`, 0.1);
    addGlass('yesterday', 30);
    await openToday();
    expect(await screen.findByRole('button', { name: 'Add a glass of water, 56 glasses today' })).toBeTruthy();
    expect(waterButton().props.accessibilityActions).toEqual([
      { name: 'remove-last', label: 'Remove the last glass of water' },
      { name: 'longpress', label: 'Remove all water today' },
      { name: 'change-goal', label: 'Change your goal' },
    ]);
    await fireEvent(waterButton(), 'longPress');
    expect(screen.getByText('All 56 glasses logged today will be removed.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Keep it' }));
    expect(live()).toHaveLength(57);

    await fireEvent(waterButton(), 'longPress');
    await fireEvent.press(screen.getByRole('button', { name: 'Remove all' }));
    expect(await screen.findByRole('button', { name: 'Add a glass of water, 0 glasses today' })).toBeTruthy();
    expect(live().map((r) => r.id)).toEqual(['yesterday']);
    expect(rows()).toHaveLength(57); // soft delete only
    expect(announced()).toContain('56 glasses removed. 0 glasses today.');
  });

  it('TC-FR05-09 a failed removal changes nothing and says so', async () => {
    addGlass('a');
    await openToday();
    expect(await screen.findByRole('button', { name: 'Add a glass of water, 1 glass today' })).toBeTruthy();
    controlWrites('UPDATE water_log', 'fail');
    await removeOne();
    // In the sheet, and on Today behind it.
    expect(await screen.findAllByText("Couldn't remove water. Please try again.")).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Add a glass of water, 1 glass today' })).toBeTruthy();
    expect(live()).toHaveLength(1);
  });

  it('TC-FR05-09 "Remove all water today" in the sheet asks first too, one pop-up at a time', async () => {
    addGlass('a');
    addGlass('b');
    await openToday();
    await screen.findByRole('button', { name: 'Add a glass of water, 2 glasses today' });
    await fireEvent.press(amount());
    await fireEvent.press(screen.getByRole('button', { name: 'Remove all water today' }));
    expect(screen.queryByTestId('water-sheet')).toBeNull();
    expect(live()).toHaveLength(2); // nothing yet
    await fireEvent.press(screen.getByRole('button', { name: 'Remove all' }));
    await waitFor(() => expect(live()).toHaveLength(0));
    expect(rows()).toHaveLength(2); // soft delete only
  });

  it('TC-FR05-09 TalkBack can remove a glass and change the goal from the circle itself', async () => {
    addGlass('a');
    await openToday();
    await screen.findByRole('button', { name: 'Add a glass of water, 1 glass today' });
    const act1 = (actionName: string) => fireEvent(waterButton(), 'accessibilityAction', { nativeEvent: { actionName } });
    await act1('remove-last');
    await waitFor(() => expect(live()).toHaveLength(0));
    await act1('change-goal');
    expect(screen.getByTestId('water-goal-sheet')).toBeTruthy();
  });

  it('TC-FR05-04 no Undo toast appears for water', async () => {
    await openToday();
    await screen.findByRole('button', { name: 'Add a glass of water, 0 glasses today' });
    await fireEvent.press(waterButton());
    await removeOne();
    expect(screen.queryByRole('button', { name: /undo/i })).toBeNull();
  });

  it('TC-FR05-11 a reload that runs mid-removal can\'t make − count a glass twice', async () => {
    addGlass('g1', 3);
    addGlass('g2', 2);
    addGlass('g3', 1);
    const { result } = await renderHook(() => useTodayWater(mockState.db!.asExpo));
    await act(() => result.current.load());
    expect(result.current.ml).toBe(750);
    const write = controlWrites('UPDATE water_log SET deleted_at', 'hold');
    let removing!: Promise<void>;
    await act(async () => {
      removing = result.current.removeLast();
    });
    // The transaction isn't exclusive: a reload can see the glass gone before
    // the removal itself has finished.
    mockState.db!.raw.prepare("UPDATE water_log SET deleted_at = 'x' WHERE id = 'g3'").run();
    await act(() => result.current.load());
    expect(result.current.ml).toBe(500);
    write.restore();
    await write.release();
    await act(() => removing);
    expect(result.current.ml).toBe(500); // not 250
  });
});

describe('The + Glass of water tick', () => {
  it('TC-FR05-01 the tick (confirmKey) only follows a save that worked', async () => {
    const { result } = await renderHook(() => useTodayWater(mockState.db!.asExpo));
    await act(() => result.current.load());
    const failing = controlWrites('INSERT INTO water_log', 'fail');
    await act(() => result.current.add());
    expect(result.current.confirmKey).toBe(0); // failed: no "saved" tick
    expect(result.current.ml).toBe(0); // and the total went back
    failing.restore();
    await act(() => result.current.add());
    expect(result.current.confirmKey).toBe(1);
  });
});

describe('useTodayWater: saves, reads and removals together', () => {
  it('TC-FR05-11 a reload while a glass is still saving waits for it (the glass never vanishes)', async () => {
    const { result } = await renderHook(() => useTodayWater(mockState.db!.asExpo));
    await act(() => result.current.load());
    const writes = controlWrites('INSERT INTO water_log', 'hold');
    let adding!: Promise<void>;
    await act(async () => {
      adding = result.current.add();
    });
    expect(result.current.ml).toBe(250);
    let reload!: Promise<void>;
    await act(async () => {
      reload = result.current.load(); // e.g. Today comes back into view
    });
    writes.restore();
    await writes.release();
    await act(() => Promise.all([adding, reload]));
    expect(result.current.ml).toBe(250); // not 0
  });

  it('TC-FR05-11 a failed read forgets the old total, so the next + reads the real one instead of adding to it', async () => {
    addGlass('a', 1);
    const { result } = await renderHook(() => useTodayWater(mockState.db!.asExpo));
    await act(() => result.current.load());
    expect(result.current.ml).toBe(250);
    const reads = breakReads('FROM water_log');
    await act(() => result.current.load());
    expect(result.current.ml).toBeNull();
    reads.restore();
    await act(() => result.current.add());
    expect(result.current.ml).toBe(500); // read from the database, not guessed
  });

  it('TC-FR05-11 + during a removal waits for it to finish before saving (never inside its transaction)', async () => {
    addGlass('a', 1);
    const { result } = await renderHook(() => useTodayWater(mockState.db!.asExpo));
    await act(() => result.current.load());
    const remove = controlWrites('UPDATE water_log SET deleted_at', 'hold');
    let removing!: Promise<void>;
    await act(async () => {
      removing = result.current.removeLast();
    });
    let adding!: Promise<void>;
    await act(async () => {
      adding = result.current.add();
    });
    expect(rows()).toHaveLength(1); // the new glass waits for the removal
    remove.restore();
    await remove.release();
    await act(() => Promise.all([removing, adding]));
    expect(live()).toHaveLength(1); // 'a' removed, the new glass saved
    expect(live()[0].id).not.toBe('a');
  });

  it('TC-FR05-11 + tapped while a reload is reading: the re-read waits for the glass (it never vanishes)', async () => {
    const { result } = await renderHook(() => useTodayWater(mockState.db!.asExpo));
    await act(() => result.current.load());
    const reads = controlReads('FROM water_log', 'hold');
    const writes = controlWrites('INSERT INTO water_log', 'hold');
    let reload!: Promise<void>;
    let adding!: Promise<void>;
    await act(async () => {
      reload = result.current.load(); // Today comes into view: reading...
    });
    await act(async () => {
      adding = result.current.add(); // ...and + is tapped during the read
    });
    expect(result.current.ml).toBe(250);
    reads.restore();
    await reads.release(); // the first read (0) is out of date: read again
    writes.restore();
    await writes.release();
    await act(() => Promise.all([reload, adding]));
    expect(result.current.ml).toBe(250); // not 0
  });

  it('TC-FR05-11 a read fails while a glass is saving: after the save, the real total is read', async () => {
    addGlass('a', 1);
    const { result } = await renderHook(() => useTodayWater(mockState.db!.asExpo));
    await act(() => result.current.load());
    const reads = breakReads('FROM water_log');
    const writes = controlWrites('INSERT INTO water_log', 'hold');
    let loading!: Promise<void>;
    let adding!: Promise<void>;
    await act(async () => {
      loading = result.current.load();
      adding = result.current.add();
    });
    await act(() => loading);
    expect(result.current.ml).toBeNull(); // the failed read forgot the total
    reads.restore();
    writes.restore();
    await writes.release();
    await act(() => adding);
    expect(result.current.ml).toBe(500); // read from the database, not guessed
  });

  it('TC-FR05-11 + tapped while − waits for an earlier glass: the removal waits for it too (never runs while a glass saves)', async () => {
    addGlass('a', 1);
    const { result } = await renderHook(() => useTodayWater(mockState.db!.asExpo));
    await act(() => result.current.load());
    const db = mockState.db!.asExpo as unknown as { runAsync: (sql: string, params?: unknown[]) => Promise<unknown> };
    const real = db.runAsync.bind(db);
    const held: (() => void)[] = [];
    const log: string[] = [];
    db.runAsync = (sql, params) => {
      if (sql.includes('UPDATE water_log SET deleted_at')) log.push('removal');
      if (!sql.includes('INSERT INTO water_log')) return real(sql, params);
      return new Promise((resolve, reject) =>
        held.push(() =>
          real(sql, params).then((r) => {
            log.push('glass saved');
            resolve(r);
          }, reject),
        ),
      );
    };
    let g1!: Promise<void>;
    let removing!: Promise<void>;
    let g2!: Promise<void>;
    await act(async () => {
      g1 = result.current.add();
    });
    await act(async () => {
      removing = result.current.removeLast(); // waits for the first glass
    });
    await act(async () => {
      g2 = result.current.add(); // tapped while the removal waits
    });
    await act(async () => held.shift()!()); // the first glass saves
    expect(log).toEqual(['glass saved']); // the removal hasn't started: the second glass is still saving
    await act(async () => held.shift()!());
    db.runAsync = real;
    await act(() => Promise.all([g1, removing, g2]));
    expect(log).toEqual(['glass saved', 'glass saved', 'removal']);
    expect(live()).toHaveLength(2); // 3 glasses, one removed
  });

  it('TC-FR05-11 + tapped while a reload waits for an earlier glass: the reload waits for both', async () => {
    const { result } = await renderHook(() => useTodayWater(mockState.db!.asExpo));
    await act(() => result.current.load());
    const db = mockState.db!.asExpo as unknown as { runAsync: (sql: string, params?: unknown[]) => Promise<unknown> };
    const real = db.runAsync.bind(db);
    const held: (() => void)[] = [];
    db.runAsync = (sql, params) =>
      sql.includes('INSERT INTO water_log')
        ? new Promise((resolve, reject) => held.push(() => real(sql, params).then(resolve, reject)))
        : real(sql, params);
    let a!: Promise<void>;
    let reload!: Promise<void>;
    let b!: Promise<void>;
    await act(async () => {
      a = result.current.add(); // glass A saving
    });
    await act(async () => {
      reload = result.current.load(); // waits for A
    });
    await act(async () => {
      b = result.current.add(); // glass B tapped while the reload waits
    });
    await act(async () => held.shift()!()); // only A saves
    await act(async () => held.shift()!()); // then B
    db.runAsync = real;
    await act(() => Promise.all([a, reload, b]));
    expect(result.current.ml).toBe(500); // both glasses, never 250
  });
});

