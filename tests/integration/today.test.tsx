// =============================================================================
// Integration test: Today timeline -> Edit (Log stool in edit mode) / Delete
// -----------------------------------------------------------------------------
// The real Today screen, the real Log stool screen and real SQL on an
// in-memory SQLite. Only navigation and the database hook are faked.
// =============================================================================
import { beforeEach, afterEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { AppState } from 'react-native';

import TodayScreen from '@/app/(tabs)/index';
import LogStoolScreen from '@/app/log-stool';
import { SQL, stoolInsertParams } from '@/db/queries';
import { NO_SYMPTOMS, type NewStool } from '@/lib/stool';
import { createTestDb, type TestDb } from '@/tests/helpers/nodeSqliteDb';

// ---- Fakes for the edges ----------------------------------------------------
type MockGuard = { on: boolean; disabled: boolean; callback: ((e: { repeat: () => void }) => void) | null };
const mockState: { db: TestDb | null; params: Record<string, string>; guard: MockGuard; left: boolean } = {
  db: null,
  params: {},
  guard: { on: false, disabled: false, callback: null },
  left: false,
};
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
    // Like the real hook while the screen is in view: run the effect on mount.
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
  };
});
jest.mock('@/db/key', () => ({ DB_KEY_PATTERN: /^[0-9a-f]{64}$/, getOrCreateDbKey: jest.fn() }));
let mockUuid = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${++mockUuid}` }));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { router } = require('expo-router') as { router: Record<'replace' | 'back' | 'push', jest.Mock> };

// ---- Helpers -----------------------------------------------------------------
type Row = { id: string; bristol_type: number | null; urgency: number; logged_at: string; deleted_at: string | null };
const rows = () => mockState.db!.raw.prepare('SELECT * FROM stool_log ORDER BY id').all() as Row[];
const HOUR = 3_600_000;

/** Puts an entry in the database, as Log stool would have, `hoursAgo` before now. */
function addEntry(id: string, input: Partial<NewStool> & { bristolType?: NewStool['bristolType'] }, hoursAgo = 0) {
  const loggedAt = new Date(Date.now() - hoursAgo * HOUR);
  const entry = (
    input.passed === false
      ? { passed: false, loggedAt, symptoms: input.symptoms ?? NO_SYMPTOMS }
      : { passed: true, bristolType: input.bristolType ?? 4, loggedAt, symptoms: input.symptoms ?? NO_SYMPTOMS }
  ) as NewStool;
  mockState.db!.raw.prepare(SQL.insertStool).run(...stoolInsertParams(id, entry, loggedAt));
}

async function openToday() {
  mockState.params = {};
  await render(<TodayScreen />);
}

beforeEach(() => {
  mockState.db = createTestDb();
  mockState.guard = { on: false, disabled: false, callback: null };
  mockState.left = false;
  jest.clearAllMocks();
});
afterEach(() => mockState.db!.raw.close());

// ---- Tests -------------------------------------------------------------------
describe('Today', () => {
  it('TC-FR12-01 an empty day: Gus says so in a full sentence, and the Stool tile opens the form', async () => {
    await openToday();
    expect(await screen.findByText("Nothing logged yet today. Log a stool, a meal or heartburn to get started.")).toBeTruthy();
    expect(screen.getByText('Your entries for today will show here.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Log a stool' }));
    expect(router.push).toHaveBeenCalledWith('/log-stool');
  });

  it("TC-FR12-01 shows today's live entries only (not undone ones, not other days)", async () => {
    addEntry('a', { bristolType: 4, symptoms: { ...NO_SYMPTOMS, urgency: true } });
    addEntry('b', { passed: false, symptoms: { ...NO_SYMPTOMS, straining: true } });
    addEntry('old', { bristolType: 2 }, 72);
    addEntry('gone', { bristolType: 7 });
    mockState.db!.raw.prepare(SQL.softDeleteStool).run(new Date().toISOString(), new Date().toISOString(), 'gone');

    await openToday();
    expect(await screen.findByText("You've logged 2 entries today. Nice work keeping track.")).toBeTruthy();
    expect(screen.getByText('Type 4: Smooth and soft · Healthy')).toBeTruthy();
    expect(screen.getByText('Urgent')).toBeTruthy();
    expect(screen.getByText('Tried, nothing passed')).toBeTruthy();
    expect(screen.queryByText(/Type 2:/)).toBeNull();
    expect(screen.queryByText(/Type 7:/)).toBeNull();
  });

  it('TC-FR17-01 no GP card or GP words on Today; the flagged entry shows a hazard triangle, others don\'t', async () => {
    addEntry('a', { bristolType: 4, symptoms: { ...NO_SYMPTOMS, black: true } });
    addEntry('b', { bristolType: 3 }, 1);
    await openToday();
    await screen.findByText(/Type 4:/);
    expect(screen.queryByTestId('gp-card')).toBeNull();
    expect(screen.getAllByTestId('gp-warning')).toHaveLength(1);
    expect(screen.queryByText('Worth a chat with your GP')).toBeNull(); // the symbol only
    // TalkBack still hears it as part of that entry.
    expect(screen.getByLabelText(/^\d.*Type 4:.*\. Worth a chat with your GP$/)).toBeTruthy();
  });

  it('TC-FR13-01 the wireframe layout: stats bar, Gus in a bubble, goals counted from the logs', async () => {
    addEntry('a', { bristolType: 4 });
    addEntry('b', { passed: false }); // "Tried, nothing passed" counts for the goal
    await openToday();
    expect(await screen.findByText("You've logged 2 entries today. Nice work keeping track.")).toBeTruthy();
    expect(screen.getByTestId('daily-goals')).toBeTruthy();
    expect(screen.getByText('1 of 4')).toBeTruthy(); // stool done; meals, water, mood not
    expect(screen.getByLabelText('Log a stool, 2/1, done')).toBeTruthy();
    expect(screen.getByLabelText('Log 3 meals, 0/3')).toBeTruthy();
    // The water row is a button (it opens the goal picker, #53).
    expect(screen.getByRole('button', { name: 'Drink 2 L water, 0 ml / 2 L' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Add a glass of water/ })).toBeTruthy();
    expect(screen.getByText('+ Glass of water')).toBeTruthy(); // the tile says what a tap adds
    // "–", never a made-up 0 (the Mood tile is a placeholder too, so look inside the goals card).
    expect(within(screen.getByTestId('daily-goals')).getByLabelText('Mood check-in, not built yet')).toBeTruthy();
    expect(screen.getByLabelText('Water today, 0 ml')).toBeTruthy();
  });

  it('TC-FR13-01 placeholders: no made-up numbers, dimmed, and not tappable', async () => {
    await openToday();
    await screen.findByTestId('daily-goals');
    expect(screen.getByLabelText('Streak, not built yet')).toBeTruthy();
    expect(screen.getByLabelText('XP, not built yet')).toBeTruthy();
    for (const name of ['Mood check-in, not built yet', 'Cigarette, not built yet', 'Vape, not built yet', 'Drink, not built yet']) {
      const el = screen.getByRole('button', { name });
      expect(el.props.accessibilityState.disabled).toBe(true);
    }
    await fireEvent.press(screen.getByRole('button', { name: 'Mood check-in, not built yet' }));
    expect(router.push).not.toHaveBeenCalled();
  });

  it('TC-FR06-03 Edit opens Log stool in edit mode for that entry', async () => {
    addEntry('a', { bristolType: 4 });
    await openToday();
    await fireEvent.press(await screen.findByRole('button', { name: /^Edit / }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/log-stool', params: { editId: 'a' } });
  });

  it('TC-FR06-04 Delete -> Keep it: nothing changes', async () => {
    addEntry('a', { bristolType: 4 });
    await openToday();
    await fireEvent.press(await screen.findByRole('button', { name: /^Delete / }));
    expect(screen.getByText('Delete this entry?')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Keep it' }));
    expect(rows()[0].deleted_at).toBeNull();
    expect(screen.getByText(/Type 4:/)).toBeTruthy();
  });

  it('TC-FR06-04 Delete -> Delete: soft delete (row kept), gone from the list', async () => {
    addEntry('a', { bristolType: 4 });
    await openToday();
    await fireEvent.press(await screen.findByRole('button', { name: /^Delete / }));
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByText(/Type 4:/)).toBeNull());
    expect(rows()).toHaveLength(1);
    expect(rows()[0].deleted_at).not.toBeNull();
    expect(screen.getByText("Nothing logged yet today. Log a stool, a meal or heartburn to get started.")).toBeTruthy();
  });

  it('TC-FR12-01 back from the background (e.g. the next morning): Today reloads, without fading in again', async () => {
    let onChange: ((state: string) => void) | undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      onChange = handler as (state: string) => void;
      return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const R = require('react-native-reanimated') as { withTiming: jest.Mock };
    const fades = () => R.withTiming.mock.calls.filter((c) => c[0] === 1 && (c[1] as { duration?: number })?.duration === 250);
    await openToday();
    await screen.findByText('Your entries for today will show here.');
    expect(fades()).toHaveLength(1); // Today faded in once everything had loaded
    addEntry('a', { bristolType: 4 }); // e.g. the day changed while it was in the background
    await act(async () => onChange!('active'));
    expect(await screen.findByText(/Type 4:/)).toBeTruthy();
    expect(fades()).toHaveLength(1); // not again
  });

  it('a failed read says so and offers Try again', async () => {
    const db = mockState.db!.asExpo as unknown as { getAllAsync: () => Promise<unknown> };
    db.getAllAsync = async () => {
      throw new Error('locked');
    };
    await openToday();
    expect(await screen.findByText("Couldn't load today's log.")).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
});

describe('Log stool in edit mode', () => {
  async function openEdit(id: string) {
    mockState.params = { editId: id };
    await render(<LogStoolScreen />);
  }

  it('TC-FR06-03 loads the entry, SAVE updates it in place (same time, no new row) and goes back', async () => {
    addEntry('a', { bristolType: 4 }, 2);
    const timeBefore = rows()[0].logged_at;
    await openEdit('a');
    expect(await screen.findByText('Change this entry')).toBeTruthy();
    await waitFor(() => expect(screen.getByRole('radio', { name: /^Type 4:/ })).toBeChecked());

    await fireEvent.press(screen.getByRole('radio', { name: /^Type 6:/ }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Urgent' }));
    await fireEvent.press(screen.getByRole('button', { name: /^Save/ }));

    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect(router.replace).not.toHaveBeenCalled(); // no Saved screen for an edit
    expect(mockState.left).toBe(true);
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toMatchObject({ id: 'a', bristol_type: 6, urgency: 1, logged_at: timeBefore });
  });

  it('TC-FR17-01 ticking Blood while editing shows the GP card on the form, and SAVE keeps it', async () => {
    addEntry('a', { bristolType: 4 });
    await openEdit('a');
    await waitFor(() => expect(screen.getByRole('radio', { name: /^Type 4:/ })).toBeChecked());
    expect(screen.queryByTestId('gp-card')).toBeNull();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Blood' }));
    expect(screen.getByTestId('gp-card')).toBeTruthy(); // an edit never reaches Saved, so it shows here
    await fireEvent.press(screen.getByRole('button', { name: /^Save/ }));
    await waitFor(() => expect(router.back).toHaveBeenCalled());
    // Saved with Blood: Today then shows the triangle for it (TC-FR17-01 above renders that).
    expect(mockState.db!.raw.prepare('SELECT blood FROM stool_log WHERE id = ?').get('a')).toEqual({ blood: 1 });
  });

  it('TC-FR06-03 closing without changes leaves straight away; after a change it asks first', async () => {
    addEntry('a', { bristolType: 4 });
    await openEdit('a');
    await waitFor(() => expect(screen.getByRole('radio', { name: /^Type 4:/ })).toBeChecked());
    await fireEvent.press(screen.getByRole('button', { name: 'Close without saving' }));
    expect(mockState.left).toBe(true);
    expect(screen.queryByTestId('confirm-dialog')).toBeNull();
  });

  it('TC-FR06-03 ...after a change it asks "Discard this log?"', async () => {
    addEntry('a', { bristolType: 4 });
    await openEdit('a');
    await waitFor(() => expect(screen.getByRole('radio', { name: /^Type 4:/ })).toBeChecked());
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 5:/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Close without saving' }));
    expect(mockState.left).toBe(false);
    expect(screen.queryByTestId('confirm-dialog')).not.toBeNull();
  });

  it('TC-FR06-03 an undone or unknown entry cannot be edited (SAVE stays off, nothing is inserted)', async () => {
    addEntry('a', { bristolType: 4 });
    mockState.db!.raw.prepare(SQL.softDeleteStool).run(new Date().toISOString(), new Date().toISOString(), 'a');
    await openEdit('a');
    expect(await screen.findByText("This entry was deleted, so it can't be changed.")).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 6:/ }));
    expect(screen.getByRole('button', { name: /^Save/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'TRIED, NOTHING PASSED' })).toBeDisabled();
    expect(rows()).toHaveLength(1);
  });

  it('TC-FR06-03 an entry undone WHILE editing is not changed, and the form stays with an error', async () => {
    addEntry('a', { bristolType: 4 });
    await openEdit('a');
    await waitFor(() => expect(screen.getByRole('radio', { name: /^Type 4:/ })).toBeChecked());
    mockState.db!.raw.prepare(SQL.softDeleteStool).run(new Date().toISOString(), new Date().toISOString(), 'a');
    await fireEvent.press(screen.getByRole('radio', { name: /^Type 6:/ }));
    await fireEvent.press(screen.getByRole('button', { name: /^Save/ }));
    expect(await screen.findByText("This entry was deleted, so it can't be changed.")).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Save/ })).toBeDisabled();
    expect(router.back).not.toHaveBeenCalled();
    expect(rows()[0].bristol_type).toBe(4);
  });
});
