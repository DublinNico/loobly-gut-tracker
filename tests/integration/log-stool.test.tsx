// =============================================================================
// Integration test: Log stool screen -> database -> Saved screen -> Undo
// -----------------------------------------------------------------------------
// Unit tests check pieces alone. This checks they work TOGETHER: the real
// screens, the real db/ functions and real SQL on an in-memory SQLite.
// Only the edges are faked: navigation (expo-router) and which database the
// screen gets (expo-sqlite's hook), plus the key module (no phone storage).
// =============================================================================
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import LogStoolScreen from '@/app/log-stool';
import SavedScreen from '@/app/saved';
import { createTestDb, type TestDb } from '@/tests/helpers/nodeSqliteDb';

// ---- Fakes for the edges ----------------------------------------------------
// jest.mock factories may only use variables whose names start with `mock`.
/** A stand-in for expo-router's usePreventRemove: what the screen asked for. */
type MockGuard = {
  on: boolean; // the hook's first argument on the latest render
  disabled: boolean; // disablePrevention() or repeat() was called
  callback: ((e: { data: { action: object }; repeat: () => void }) => void) | null;
};
const mockState: {
  db: TestDb | null;
  params: Record<string, string | string[]>;
  redirectedTo: string | null;
  guard: MockGuard;
  /** True once the screen really left (not blocked by the guard). */
  left: boolean;
} = {
  db: null,
  params: {},
  redirectedTo: null,
  guard: { on: false, disabled: false, callback: null },
  left: false,
};

/**
 * Leaving the screen, the way the real navigator does it: if the guard is on
 * (and not disabled), the leave is blocked and the screen's callback gets a
 * `repeat` to finish it later. Otherwise the screen leaves.
 */
function mockLeave() {
  const g = mockState.guard;
  if (g.on && !g.disabled && g.callback) {
    g.callback({
      data: { action: {} },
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
jest.mock('expo-router', () => ({
  router: { replace: jest.fn(() => mockLeave()), back: jest.fn(() => mockLeave()), push: jest.fn() },
  useLocalSearchParams: () => mockState.params,
  usePreventRemove: (on: boolean, callback: MockGuard['callback']) => {
    const g = mockState.guard;
    // Like the real hook: a NEW value of `on` re-arms the guard.
    if (on !== g.on) g.disabled = false;
    g.on = on;
    g.callback = callback;
    return () => {
      g.disabled = true;
    };
  },
  // Redirect stands in for navigation: it records where it was sent.
  Redirect: ({ href }: { href: string }) => {
    mockState.redirectedTo = href;
    return null;
  },
}));
jest.mock('@/db/key', () => ({ DB_KEY_PATTERN: /^[0-9a-f]{64}$/, getOrCreateDbKey: jest.fn() }));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success' },
}));
let mockUuid = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${++mockUuid}` }));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { router } = require('expo-router') as { router: Record<'replace' | 'back' | 'push', jest.Mock> };

// ---- Helpers -----------------------------------------------------------------
type Row = { id: string; passed: number; bristol_type: number | null; straining: number; blood: number; deleted_at: string | null };
const rows = () => mockState.db!.raw.prepare('SELECT * FROM stool_log').all() as Row[];
const liveCount = () => rows().filter((r) => r.deleted_at === null).length;

/** Opens Log stool, as if from Today (or from Undo, with params). */
async function openLogStool(params: Record<string, string | string[]> = {}) {
  mockState.params = params;
  await render(<LogStoolScreen />);
}

/** Opens Saved for an id, as router.replace('/saved?id=…') would. */
async function openSaved(id: string, extra: Record<string, string> = {}) {
  mockState.params = { id, ...extra };
  await render(<SavedScreen />);
}

/** The id Log stool sent to the Saved screen. */
function savedIdFromRouter(): string {
  expect(router.replace).toHaveBeenCalledWith({ pathname: '/saved', params: expect.objectContaining({ id: expect.any(String) }) });
  return (router.replace.mock.calls[0][0] as { params: { id: string } }).params.id;
}

/** The params Log stool sent to the Saved screen. */
function savedParamsFromRouter(): Record<string, string> {
  return (router.replace.mock.calls[0][0] as { params: Record<string, string> }).params;
}

const SAVE = { name: /^Save/ };


beforeEach(() => {
  mockState.db = createTestDb();
  mockState.redirectedTo = null;
  mockState.guard = { on: false, disabled: false, callback: null };
  mockState.left = false;
  jest.clearAllMocks(); // clears call counts; keeps the fake implementations
});
afterEach(() => mockState.db!.raw.close());

// ---- Tests -------------------------------------------------------------------
describe('Log stool -> database -> Saved', () => {
  it('TC-FR01-03 SAVE is disabled until a type is picked', async () => {
    await openLogStool();
    expect(screen.getByRole('button', SAVE)).toBeDisabled();
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 4:/ }));
    expect(screen.getByRole('button', SAVE)).toBeEnabled();
  });

  it('TC-FR01-02 pick Type 4 + SAVE -> one row with the current time, Saved opens', async () => {
    const before = Date.now();
    await openLogStool();
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 4:/ }));
    await fireEvent.press(screen.getByRole('button', SAVE));

    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const id = savedIdFromRouter();
    const [row] = rows();
    expect(rows()).toHaveLength(1);
    expect(row).toMatchObject({ id, passed: 1, bristol_type: 4, deleted_at: null });
    const loggedAt = Date.parse((row as unknown as { logged_at: string }).logged_at);
    expect(loggedAt).toBeGreaterThanOrEqual(before - 1000);
    expect(loggedAt).toBeLessThanOrEqual(Date.now());

    expect(savedParamsFromRouter()).toEqual({ id }); // no red flag passed along

    await openSaved(id);
    expect(await screen.findByText('Type 4 is in the healthy range.')).toBeTruthy();
    expect(screen.queryByTestId('gp-card')).toBeNull();
    expect(screen.getByLabelText('Gus the bean, cheering')).toBeTruthy();
  });

  it('TC-FR01-04 double-tapping SAVE saves only once', async () => {
    await openLogStool();
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 3:/ }));
    // Note: React's test act() finishes each tap's save before the next tap,
    // so this is "tap, tap" rather than two taps in the same instant. The
    // same-instant case is covered by the savingRef guard in log-stool.tsx.
    await fireEvent.press(screen.getByRole('button', SAVE));
    // After the first tap SAVE stays disabled (Saved is replacing this screen).
    expect(screen.getByRole('button', SAVE)).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', SAVE));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    expect(rows()).toHaveLength(1);
    expect(router.replace).toHaveBeenCalledTimes(1);
  });

  it('TC-FR01-05 TRIED, NOTHING PASSED with Straining -> passed 0, no type', async () => {
    await openLogStool();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Straining' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Tried, nothing passed' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toMatchObject({ passed: 0, bristol_type: null, straining: 1 });

    await openSaved(savedIdFromRouter());
    expect(await screen.findByText('Trying still counts, so thanks for logging it.')).toBeTruthy();
  });

  it('TC-FR17-01 ticking Blood -> the Saved screen shows the GP card', async () => {
    await openLogStool();
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 4:/ }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Blood' }));
    await fireEvent.press(screen.getByRole('button', SAVE));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    expect(rows()[0].blood).toBe(1);
    expect(savedParamsFromRouter()).toMatchObject({ redFlag: '1' }); // passed along

    await openSaved(savedIdFromRouter(), { redFlag: '1' });
    expect(await screen.findByTestId('gp-card')).toBeTruthy();
    expect(screen.getByText('Logged.')).toBeTruthy(); // calm heading, not "Nice one!"
  });

  it('TC-FR14-01 Saved after a healthy stool: Gus cheers (jump), confetti bursts and the phone buzzes once', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Haptics = require('expo-haptics') as { notificationAsync: jest.Mock };
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const R = require('react-native-reanimated') as { withTiming: jest.Mock };
    await openLogStool();
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 4:/ }));
    await fireEvent.press(screen.getByRole('button', SAVE));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    Haptics.notificationAsync.mockClear();
    R.withTiming.mockClear();
    await openSaved(savedIdFromRouter());
    expect(await screen.findByLabelText('Gus the bean, cheering')).toBeTruthy();
    expect(screen.getAllByTestId('confetti-piece', { includeHiddenElements: true })).toHaveLength(10);
    expect(Haptics.notificationAsync.mock.calls).toEqual([['success']]);
    const targets = R.withTiming.mock.calls.map((c) => c[0]);
    expect(targets).toEqual(expect.arrayContaining([-24, 15, -15])); // the jump and the arm swing
    // Nothing waits for it: CONTINUE works straight away (no timers advanced).
    router.back.mockClear();
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('TC-FR14-02 a red flag (Blood): calm Gus, no confetti, no buzz', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Haptics = require('expo-haptics') as { notificationAsync: jest.Mock };
    await openLogStool();
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 4:/ }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Blood' }));
    await fireEvent.press(screen.getByRole('button', SAVE));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    Haptics.notificationAsync.mockClear();
    await openSaved(savedIdFromRouter(), { redFlag: '1' });
    expect(await screen.findByTestId('gp-card')).toBeTruthy();
    expect(screen.queryByLabelText('Gus the bean, cheering')).toBeNull();
    expect(screen.queryAllByTestId('confetti-piece', { includeHiddenElements: true })).toHaveLength(0);
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  });

  it('TC-FR14-03 Reduce Motion: Gus cheers without jumping, no confetti; the buzz stays', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Haptics = require('expo-haptics') as { notificationAsync: jest.Mock };
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const R = require('react-native-reanimated') as { useReducedMotion: jest.Mock; withSequence: jest.Mock };
    await openLogStool();
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 4:/ }));
    await fireEvent.press(screen.getByRole('button', SAVE));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    R.useReducedMotion.mockReturnValue(true);
    try {
      Haptics.notificationAsync.mockClear();
      R.withSequence.mockClear();
      await openSaved(savedIdFromRouter());
      expect(await screen.findByLabelText('Gus the bean, cheering')).toBeTruthy();
      expect(screen.queryAllByTestId('confetti-piece', { includeHiddenElements: true })).toHaveLength(0);
      expect(R.withSequence).not.toHaveBeenCalled();
      expect(Haptics.notificationAsync.mock.calls).toEqual([['success']]);
    } finally {
      // Even if a check fails, later tests mustn't run with Reduce Motion on.
      R.useReducedMotion.mockReturnValue(false);
    }
  });

  it('TC-FR01-03 tapping the greyed SAVE (no type) saves nothing and scrolls to the stool types', async () => {
    await openLogStool();
    const { ScrollView } = jest.requireActual<typeof import('react-native')>('react-native');
    const scrollTo = jest.spyOn(ScrollView.prototype as unknown as { scrollTo: (o: object) => void }, 'scrollTo').mockImplementation(() => {});
    try {
      expect(screen.getByRole('button', { name: 'Save, pick a type first' })).toBeDisabled(); // TalkBack: still disabled
      await fireEvent.press(screen.getByRole('button', { name: 'Save, pick a type first' }));
      expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: true }); // the types are at the top
      expect(rows()).toHaveLength(0);
      expect(router.replace).not.toHaveBeenCalled();
    } finally {
      scrollTo.mockRestore();
    }
  });

  it('TC-FR01-11 nothing is picked at first: a question, not an answer; then the name and its range show large', async () => {
    await openLogStool();
    expect(screen.getByText('Which is closest?')).toBeTruthy();
    for (const tile of screen.getAllByRole('radio')) expect(tile).not.toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 7:/ }));
    expect(screen.getByText('Watery')).toBeTruthy();
    expect(screen.getByText('Type 7 is on the loose side.')).toBeTruthy();
    expect(screen.queryByText('Which is closest?')).toBeNull();
  });

  it('TC-FR01-03 with Reduce Motion, the greyed SAVE jumps to the stool types (no glide)', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const R = require('react-native-reanimated') as { useReducedMotion: jest.Mock };
    R.useReducedMotion.mockReturnValue(true);
    const { ScrollView } = jest.requireActual<typeof import('react-native')>('react-native');
    const scrollTo = jest.spyOn(ScrollView.prototype as unknown as { scrollTo: (o: object) => void }, 'scrollTo').mockImplementation(() => {});
    try {
      await openLogStool();
      await fireEvent.press(screen.getByRole('button', { name: 'Save, pick a type first' }));
      expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ animated: false }));
    } finally {
      scrollTo.mockRestore();
      R.useReducedMotion.mockReturnValue(false);
    }
  });

  it('TC-EN03-02 the X closes the screen and saves nothing', async () => {
    await openLogStool();
    await fireEvent.press(screen.getByRole('button', { name: 'Close without saving' }));
    expect(router.back).toHaveBeenCalledTimes(1);
    expect(mockState.left).toBe(true);
    expect(rows()).toHaveLength(0);
  });
});

describe('Discard this log? (unsaved choices)', () => {
  const X = { name: 'Close without saving' };
  const dialog = () => screen.queryByTestId('confirm-dialog');

  it('TC-EN03-04 X with nothing picked closes straight away, no dialog', async () => {
    await openLogStool();
    await fireEvent.press(screen.getByRole('button', X));
    expect(mockState.left).toBe(true);
    expect(dialog()).toBeNull();
  });

  it('TC-EN03-04 type picked + X -> dialog; Keep editing keeps every choice', async () => {
    await openLogStool();
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 4:/ }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Pain' }));
    await fireEvent.press(screen.getByRole('button', X));

    expect(mockState.left).toBe(false); // blocked
    expect(dialog()).not.toBeNull();
    expect(screen.getByText('Discard this log?')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Keep editing' }));
    expect(dialog()).toBeNull();
    expect(mockState.left).toBe(false);
    expect(screen.getByRole('radio', { name: /^Type 4:/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Pain' })).toBeChecked();
  });

  it('TC-EN03-04 a symptom alone also asks first', async () => {
    await openLogStool();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Straining' }));
    await fireEvent.press(screen.getByRole('button', X));
    expect(dialog()).not.toBeNull();
  });

  it('TC-EN03-04 Discard closes the screen and saves nothing', async () => {
    await openLogStool();
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 5:/ }));
    await fireEvent.press(screen.getByRole('button', X));
    await fireEvent.press(screen.getByRole('button', { name: 'Discard' }));

    expect(mockState.left).toBe(true);
    expect(dialog()).toBeNull();
    expect(rows()).toHaveLength(0);
  });

  it('TC-EN03-04 SAVE and TRIED, NOTHING PASSED are never blocked by the dialog', async () => {
    await openLogStool();
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 3:/ }));
    await fireEvent.press(screen.getByRole('button', SAVE));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    expect(mockState.left).toBe(true);
    expect(dialog()).toBeNull();

    mockState.left = false;
    mockState.guard = { on: false, disabled: false, callback: null };
    await openLogStool();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Straining' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Tried, nothing passed' }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledTimes(2));
    expect(mockState.left).toBe(true);
    expect(dialog()).toBeNull();
    expect(rows()).toHaveLength(2);
  });

  it('TC-EN03-04 a form pre-filled by Undo asks before leaving', async () => {
    // Save, then undo (soft delete), then reopen pre-filled.
    await openLogStool();
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 6:/ }));
    await fireEvent.press(screen.getByRole('button', SAVE));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const id = savedIdFromRouter();
    mockState.db!.raw.prepare('UPDATE stool_log SET deleted_at = ? WHERE id = ?').run('2026-12-24T10:00:00.000Z', id);

    mockState.left = false;
    mockState.guard = { on: false, disabled: false, callback: null };
    await openLogStool({ undoneId: id });
    await waitFor(() => expect(screen.getByRole('radio', { name: /^Type 6:/ })).toBeChecked());
    await fireEvent.press(screen.getByRole('button', X));
    expect(mockState.left).toBe(false);
    expect(dialog()).not.toBeNull();
  });
});

describe('Undo', () => {
  it('TC-FR06-01 Undo soft-deletes the entry and reopens Log stool with the same choices', async () => {
    // Save Type 6 with Urgent.
    await openLogStool();
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 6:/ }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Urgent' }));
    await fireEvent.press(screen.getByRole('button', SAVE));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const id = savedIdFromRouter();
    expect(liveCount()).toBe(1);

    // On Saved, tap Undo.
    await openSaved(id);
    await fireEvent.press(await screen.findByRole('button', { name: 'Logged by mistake? Undo' }));
    await waitFor(() => expect(router.replace).toHaveBeenLastCalledWith({ pathname: '/log-stool', params: { undoneId: id } }));

    // The row is kept but hidden: soft delete, never a hard delete.
    expect(rows()).toHaveLength(1);
    expect(rows()[0].deleted_at).not.toBeNull();
    expect(liveCount()).toBe(0);

    // Log stool reopens pre-filled.
    await openLogStool({ undoneId: id });
    await waitFor(() => expect(screen.getByRole('radio', { name: /^Type 6:/ })).toBeChecked());
    expect(screen.getByRole('checkbox', { name: 'Urgent' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Blood' })).not.toBeChecked();
  });

  it('TC-FR06-01 double-tapping Undo only undoes once', async () => {
    await openLogStool();
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 2:/ }));
    await fireEvent.press(screen.getByRole('button', SAVE));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const id = savedIdFromRouter();
    router.replace.mockClear();

    await openSaved(id);
    const undo = await screen.findByRole('button', { name: 'Logged by mistake? Undo' });
    // The Undo link isn't a disabled-able button, so the second tap DOES
    // reach the handler: this proves the undoingRef guard ignores it.
    await fireEvent.press(undo);
    await fireEvent.press(undo);
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    expect(router.replace).toHaveBeenCalledTimes(1);
  });

  it('CONTINUE closes Saved and keeps the entry', async () => {
    await openLogStool();
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 4:/ }));
    await fireEvent.press(screen.getByRole('button', SAVE));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());

    await openSaved(savedIdFromRouter());
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(router.back).toHaveBeenCalledTimes(1);
    expect(liveCount()).toBe(1);
  });
});

describe('review fixes', () => {
  it('TC-FR01-10 Saved with no id sends you back to the tabs and touches nothing', async () => {
    mockState.params = {};
    await render(<SavedScreen />);
    expect(mockState.redirectedTo).toBe('/');
    expect(screen.queryByRole('button', { name: 'Logged by mistake? Undo' })).toBeNull();
  });

  it('TC-FR06-01 a late Undo pre-fill never overwrites what the user already tapped', async () => {
    // Save Type 2, then undo it, so there's an undone entry to pre-fill from.
    await openLogStool();
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 2:/ }));
    await fireEvent.press(screen.getByRole('button', SAVE));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const id = savedIdFromRouter();
    mockState.db!.raw.prepare('UPDATE stool_log SET deleted_at = ? WHERE id = ?').run('2026-12-24T10:00:00.000Z', id);

    // Make the pre-fill read slow, then tap Type 5 before it arrives.
    const db = mockState.db!.asExpo as unknown as { getFirstAsync: (...a: unknown[]) => Promise<unknown> };
    const realGet = db.getFirstAsync;
    let finishRead!: () => void;
    const readDone = new Promise<void>((resolve) => (finishRead = resolve));
    db.getFirstAsync = async (...args) => {
      await readDone;
      return realGet(...args);
    };
    await openLogStool({ undoneId: id });
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 5:/ }));
    // Let the slow read finish AND its result land, before checking.
    // (Checking straight away would pass even if the guard were missing.)
    await act(async () => {
      finishRead();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(screen.getByRole('radio', { name: /^Type 5:/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /^Type 2:/ })).not.toBeChecked();
  });
});

describe('PR #42 review fixes', () => {
  /** Saves an entry through the real screen and returns its id. */
  async function saveOne(pick: () => Promise<void>) {
    await openLogStool();
    await pick();
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const id = savedIdFromRouter();
    router.replace.mockClear();
    return id;
  }
  const undoRow = (id: string) =>
    mockState.db!.raw.prepare('UPDATE stool_log SET deleted_at = ? WHERE id = ?').run('2026-12-24T10:00:00.000Z', id);

  it.each([
    ['empty', { id: '  ' }],
    ['repeated', { id: ['a', 'b'] }],
  ])('TC-FR01-10 Saved with an %s id sends you back to the tabs', async (_name, params) => {
    mockState.params = params;
    await render(<SavedScreen />);
    expect(mockState.redirectedTo).toBe('/');
    expect(screen.queryByRole('button', { name: 'Logged by mistake? Undo' })).toBeNull();
  });

  it('TC-FR01-10 Saved with an unknown id sends you back to the tabs', async () => {
    await openSaved('no-such-id');
    await waitFor(() => expect(mockState.redirectedTo).toBe('/'));
  });

  it('TC-FR01-10 Saved for an already-undone entry sends you back and never offers Undo again', async () => {
    const id = await saveOne(async () => {
      await fireEvent.press(screen.getByRole('radio', { name: /^Type 4:/ }));
      await fireEvent.press(screen.getByRole('button', SAVE));
    });
    undoRow(id);
    await openSaved(id);
    await waitFor(() => expect(mockState.redirectedTo).toBe('/'));
  });

  it('TC-FR17-01 the GP card still shows if reading the entry back fails', async () => {
    const id = await saveOne(async () => {
      await fireEvent.press(screen.getByRole('radio', { name: /^Type 4:/ }));
      await fireEvent.press(screen.getByRole('checkbox', { name: 'Black' }));
      await fireEvent.press(screen.getByRole('button', SAVE));
    });
    const db = mockState.db!.asExpo as unknown as { getFirstAsync: () => Promise<unknown> };
    db.getFirstAsync = async () => {
      throw new Error('read failed');
    };
    await openSaved(id, { redFlag: '1' });
    expect(await screen.findByTestId('gp-card')).toBeTruthy();
    expect(screen.getByText('Logged.')).toBeTruthy(); // calm, not "Nice one!"
    expect(screen.getByLabelText('Gus the bean')).toBeTruthy(); // not cheering
  });

  it('TC-FR17-01 Gus never cheers when the read fails, even without a red flag (unknown is not "fine")', async () => {
    const db = mockState.db!.asExpo as unknown as { getFirstAsync: () => Promise<unknown> };
    db.getFirstAsync = async () => {
      throw new Error('read failed');
    };
    await openSaved('id-x');
    expect(await screen.findByText('Saved.')).toBeTruthy();
    expect(screen.queryByLabelText('Gus the bean, cheering')).toBeNull();
  });

  it('TC-FR06-01 CONTINUE is disabled while Undo is saving, so the two can never both happen', async () => {
    const id = await saveOne(async () => {
      await fireEvent.press(screen.getByRole('radio', { name: /^Type 4:/ }));
      await fireEvent.press(screen.getByRole('button', SAVE));
    });
    await openSaved(id);
    await screen.findByText('Type 4 is in the healthy range.');

    // Tap Undo. (RNTL's press waits for the whole Undo to finish, so CONTINUE
    // is checked right after: Saved is still on screen while Log stool
    // replaces it, and once Undo has started CONTINUE must stay dead.)
    await fireEvent.press(screen.getByRole('button', { name: 'Logged by mistake? Undo' }));
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(router.back).not.toHaveBeenCalled(); // never "kept" after Undo began
    expect(liveCount()).toBe(0);
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/log-stool', params: { undoneId: id } });
  });

  it('TC-EN03-04 an undone "nothing passed" with no symptoms still asks before closing', async () => {
    const id = await saveOne(async () => {
      await fireEvent.press(screen.getByRole('button', { name: 'Tried, nothing passed' }));
    });
    undoRow(id);
    mockState.left = false;
    mockState.guard = { on: false, disabled: false, callback: null };
    await openLogStool({ undoneId: id });
    // The pre-filled form looks empty, but it IS the undone entry.
    await waitFor(() => expect(mockState.guard.on).toBe(true));
    await fireEvent.press(screen.getByRole('button', { name: 'Close without saving' }));
    expect(mockState.left).toBe(false);
    expect(screen.queryByTestId('confirm-dialog')).not.toBeNull();
  });

  it('TC-FR06-01 the pre-fill ignores an entry that is still live, so SAVE cannot duplicate it', async () => {
    const id = await saveOne(async () => {
      await fireEvent.press(screen.getByRole('radio', { name: /^Type 6:/ }));
      await fireEvent.press(screen.getByRole('button', SAVE));
    });
    mockState.guard = { on: false, disabled: false, callback: null };
    await openLogStool({ undoneId: id }); // NOT undone
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(screen.getByRole('radio', { name: /^Type 6:/ })).not.toBeChecked();
    expect(screen.getByRole('button', SAVE)).toBeDisabled();
  });
});

describe('PR #42 review fixes, round 2', () => {
  const failWrites = () => {
    const db = mockState.db!.asExpo as unknown as { runAsync: () => Promise<unknown> };
    db.runAsync = async () => {
      throw new Error('disk full');
    };
  };

  it('TC-EN03-04 a failed save keeps the form open with its choices, and X still asks first', async () => {
    await openLogStool();
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 4:/ }));
    failWrites();
    await fireEvent.press(screen.getByRole('button', SAVE));

    expect(await screen.findByText("Couldn't save. Please try again.")).toBeTruthy();
    expect(mockState.left).toBe(false); // still on the form
    expect(screen.getByRole('radio', { name: /^Type 4:/ })).toBeChecked();
    await fireEvent.press(screen.getByRole('button', { name: 'Close without saving' }));
    expect(screen.queryByTestId('confirm-dialog')).not.toBeNull();
    expect(rows()).toHaveLength(0);
  });

  it('TC-FR06-01 a finished Undo hands over to the form (leaving Saved is not blocked)', async () => {
    await openLogStool();
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 4:/ }));
    await fireEvent.press(screen.getByRole('button', SAVE));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const id = savedIdFromRouter();
    router.replace.mockClear();
    mockState.left = false;

    await openSaved(id);
    await screen.findByText('Type 4 is in the healthy range.');
    await fireEvent.press(screen.getByRole('button', { name: 'Logged by mistake? Undo' }));
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/log-stool', params: { undoneId: id } });
    expect(mockState.left).toBe(true);
  });

  it('TC-FR06-01 a failed Undo stays on Saved with the error, and CONTINUE and Back work again', async () => {
    await openLogStool();
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 4:/ }));
    await fireEvent.press(screen.getByRole('button', SAVE));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const id = savedIdFromRouter();
    router.replace.mockClear();

    await openSaved(id);
    await screen.findByText('Type 4 is in the healthy range.');
    failWrites();
    await fireEvent.press(screen.getByRole('button', { name: 'Logged by mistake? Undo' }));

    expect(await screen.findByText("Couldn't undo. Please try again.")).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled();
    expect(mockState.guard.on).toBe(false); // Back is no longer held
    expect(liveCount()).toBe(1); // the entry is still there
  });
});

describe('Changing an entry', () => {
  /** A saved Type 4, opened with Edit. */
  async function openEdit() {
    await openLogStool();
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 4:/ }));
    await fireEvent.press(screen.getByRole('button', SAVE));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const id = savedIdFromRouter();
    await screen.unmount();
    await openLogStool({ editId: id });
    return id;
  }

  it.each(['Blood', 'Black'])('TC-FR17-01 ticking %s brings the GP card into view and announces it', async (name) => {
    const { ScrollView } = jest.requireActual<typeof import('react-native')>('react-native');
    const scrollTo = jest.spyOn(ScrollView.prototype as unknown as { scrollTo: (o: object) => void }, 'scrollTo').mockImplementation(() => {});
    try {
      await openEdit();
      await waitFor(() => expect(screen.getByRole('button', SAVE)).toBeEnabled());
      await fireEvent.press(screen.getByRole('checkbox', { name: new RegExp(name) }));
      const card = screen.getByTestId('red-flag-note');
      expect(card.props.accessibilityLiveRegion).toBe('polite');
      await fireEvent(card, 'layout', { nativeEvent: { layout: { x: 0, y: 240, width: 300, height: 130 } } });
      expect(scrollTo).toHaveBeenCalledTimes(1);
      expect(scrollTo.mock.calls[0][0]).toMatchObject({ y: 240 });
    } finally {
      scrollTo.mockRestore();
    }
  });

  it('TC-FR06-03 an entry that cannot be read is not called deleted: Try again loads it', async () => {
    const db = mockState.db!.asExpo as unknown as Record<string, (sql: string, ...rest: unknown[]) => Promise<unknown>>;
    const real = db.getFirstAsync;
    db.getFirstAsync = () => Promise.reject(new Error('disk I/O error'));
    await openLogStool({ editId: 'x' });
    expect(await screen.findByText("Couldn't load this entry.")).toBeTruthy();
    expect(screen.queryByText(/was deleted/)).toBeNull();
    expect(screen.getByRole('button', SAVE)).toBeDisabled();
    db.getFirstAsync = real;
    await fireEvent.press(screen.getByRole('button', { name: /Try again/ }));
    expect(await screen.findByText(/was deleted/)).toBeTruthy(); // read fine now: there is no entry 'x'
  });

  it('TC-FR06-03 the form stays hidden until the entry has loaded; Try again brings back the real entry', async () => {
    const id = await openEdit(); // a real, saved Type 4
    await screen.unmount();
    const db = mockState.db!.asExpo as unknown as Record<string, (sql: string, ...rest: unknown[]) => Promise<unknown>>;
    const real = db.getFirstAsync;
    const expectNoForm = () => {
      expect(screen.queryAllByRole('radio')).toHaveLength(0);
      expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
      // Exactly "Save": TalkBack must not ask for a type that isn't on the screen.
      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Tried, nothing passed' })).toBeDisabled();
    };

    // Still reading: it says so, with no empty form to tap on.
    let failRead: (e: Error) => void = () => {};
    db.getFirstAsync = () => new Promise((_, reject) => (failRead = reject));
    await openLogStool({ editId: id });
    expect(screen.getByText('Loading this entry…')).toBeTruthy();
    expectNoForm();

    // The read fails: an error and Try again, still no form.
    await act(async () => failRead(new Error('disk I/O error')));
    expect(screen.getByText("Couldn't load this entry.")).toBeTruthy();
    expect(screen.queryByText('Loading this entry…')).toBeNull();
    expectNoForm();

    // Try again works: the saved answers are there, and Save is on.
    db.getFirstAsync = real;
    await fireEvent.press(screen.getByRole('button', { name: /Try again/ }));
    expect(await screen.findByRole('radio', { name: /^Type 4:/ })).toBeChecked();
    expect(screen.getAllByRole('checkbox')).toHaveLength(6);
    expect(screen.getByRole('button', SAVE)).toBeEnabled();
    expect(screen.queryByText("Couldn't load this entry.")).toBeNull();
  });
});
