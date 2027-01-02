// =============================================================================
// Integration test: Log heartburn -> database -> Saved -> Undo, edit, Today
// (Stage 6, FR-03 #7)
// -----------------------------------------------------------------------------
// The real screens, the real db/ functions and real SQL on an in-memory
// SQLite. Only navigation and the database hook are faked (as in log-meal).
// =============================================================================
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { Dimensions, StyleSheet } from 'react-native';

import TodayScreen from '@/app/(tabs)/index';
import LogRefluxScreen from '@/app/log-reflux';
import SavedScreen from '@/app/saved';
import { en } from '@/lib/i18n/en';
import { touchTarget } from '@/theme';
import { createTestDb, type TestDb } from '@/tests/helpers/nodeSqliteDb';

const { title: CHEST_PAIN_TITLE, message: CHEST_PAIN_MESSAGE } = en.safety.chestPain;
const REFLUX_GP_TITLE = en.safety.refluxGp.title;

// ---- Fakes for the edges ----------------------------------------------------
type MockGuard = { on: boolean; disabled: boolean; callback: ((e: { repeat: () => void }) => void) | null };
const mockState: {
  db: TestDb | null;
  params: Record<string, string>;
  guard: MockGuard;
  left: boolean;
  redirectedTo: string | null;
} = { db: null, params: {}, guard: { on: false, disabled: false, callback: null }, left: false, redirectedTo: null };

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
    Redirect: ({ href }: { href: string }) => {
      mockState.redirectedTo = href;
      return null;
    },
  };
});
jest.mock('@/db/key', () => ({ DB_KEY_PATTERN: /^[0-9a-f]{64}$/, getOrCreateDbKey: jest.fn() }));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success' },
}));
let mockUuid = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `reflux-${++mockUuid}` }));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { router } = require('expo-router') as { router: Record<'replace' | 'back' | 'push', jest.Mock> };

// ---- Helpers -----------------------------------------------------------------
type RefluxRaw = { id: string; severity: number; logged_at: string; deleted_at: string | null };
const rows = () => mockState.db!.raw.prepare('SELECT * FROM reflux_log ORDER BY id').all() as RefluxRaw[];
const tagsOf = (id: string) =>
  (mockState.db!.raw.prepare('SELECT tag FROM reflux_tag WHERE reflux_id = ? ORDER BY tag').all(id) as { tag: string }[]).map(
    (r) => r.tag,
  );
const SAVE = { name: /^Save/ };
const NONE = { name: 'No heartburn' };

/** Makes reads whose SQL contains `match` fail (or never finish, with 'hang'). */
function breakReads(match: string, how: 'fail' | 'hang' = 'fail') {
  const db = mockState.db!.asExpo as unknown as Record<string, (sql: string, ...rest: unknown[]) => Promise<unknown>>;
  for (const method of ['getFirstAsync', 'getAllAsync']) {
    const real = db[method].bind(db);
    db[method] = (sql, ...rest) => {
      if (!sql.includes(match)) return real(sql, ...rest);
      return how === 'hang' ? new Promise(() => {}) : Promise.reject(new Error('disk I/O error'));
    };
  }
}

/** Adds a heartburn entry today at local noon, straight into the database. */
function addToday(id: string, severity: number, tags: string[] = []) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  const iso = d.toISOString();
  const raw = mockState.db!.raw;
  raw
    .prepare(
      'INSERT INTO reflux_log (id, logged_at, utc_offset_min, severity, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .run(id, iso, -d.getTimezoneOffset() || 0, severity, iso, iso);
  for (const t of tags) raw.prepare('INSERT INTO reflux_tag (reflux_id, tag) VALUES (?, ?)').run(id, t);
}

async function openLog(params: Record<string, string> = {}) {
  mockState.params = params;
  await render(<LogRefluxScreen />);
}

/** Logs severity 3 with the given tags; returns the Saved params. */
async function logEpisode(tags: string[] = ['Burning chest', 'Antacid']) {
  await openLog();
  await fireEvent.press(screen.getByRole('radio', { name: '3, Uncomfortable' }));
  for (const t of tags) await fireEvent.press(screen.getByRole('checkbox', { name: t }));
  await fireEvent.press(screen.getByRole('button', SAVE));
  await waitFor(() => expect(router.replace).toHaveBeenCalled());
  const call = router.replace.mock.calls[0][0] as { pathname: string; params: Record<string, string> };
  expect(call.pathname).toBe('/saved');
  return call.params;
}

beforeEach(() => {
  mockState.db = createTestDb();
  mockState.guard = { on: false, disabled: false, callback: null };
  mockState.left = false;
  mockState.redirectedTo = null;
  jest.clearAllMocks();
});
afterEach(() => mockState.db!.raw.close());

// ---- Tests -------------------------------------------------------------------
describe('Log heartburn: an episode (Scenario 1)', () => {
  it('TC-FR03-01 SAVE stays off until a severity is picked (no hint line: removed 2026-12-30)', async () => {
    await openLog();
    expect(screen.getByRole('button', SAVE)).toBeDisabled();
    // The exact words: TalkBack says why Save is greyed out.
    expect(screen.getByRole('button', { name: 'Save, pick how bad it was first' })).toBeDisabled();
    expect(screen.queryByText(/Pick 1–5/)).toBeNull();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Nausea' }));
    expect(screen.getByRole('button', SAVE)).toBeDisabled();
    await fireEvent.press(screen.getByRole('radio', { name: '4, Bad' }));
    expect(screen.getByRole('button', SAVE)).toBeEnabled();
    expect(screen.getByText('Bad')).toBeTruthy(); // the picked word beside "How bad?"
  });

  it('TC-FR03-01 severity is pick-one', async () => {
    await openLog();
    await fireEvent.press(screen.getByRole('radio', { name: '2, Annoying' }));
    await fireEvent.press(screen.getByRole('radio', { name: '5, Severe' }));
    expect(screen.getByRole('radio', { name: '2, Annoying' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: '5, Severe' })).toBeChecked();
  });

  it('TC-FR03-01 severity 3 with symptoms, when it started and what helped -> one entry with its tags, Saved opens', async () => {
    const params = await logEpisode(['Burning chest', 'Lying down', 'Antacid']);
    expect(params).toEqual({ id: rows()[0].id, kind: 'reflux' });
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toMatchObject({ severity: 3, deleted_at: null });
    expect(tagsOf(rows()[0].id)).toEqual(['antacid', 'burning_chest', 'lying_down']);
  });

  it('a double tap on SAVE saves one entry', async () => {
    await openLog();
    await fireEvent.press(screen.getByRole('radio', { name: '1, Mild' }));
    await fireEvent.press(screen.getByRole('button', SAVE));
    await fireEvent.press(screen.getByRole('button', SAVE));
    await waitFor(() => expect(router.replace).toHaveBeenCalledTimes(1));
    expect(rows()).toHaveLength(1);
  });

  it('a failed save keeps the form and saves nothing', async () => {
    const db = mockState.db!.asExpo as unknown as { runAsync: (sql: string, ...r: unknown[]) => Promise<unknown> };
    const real = db.runAsync.bind(db);
    db.runAsync = (sql, ...r) => (sql.includes('INSERT INTO reflux_tag') ? Promise.reject(new Error('disk full')) : real(sql, ...r));
    await openLog();
    await fireEvent.press(screen.getByRole('radio', { name: '3, Uncomfortable' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Burping' }));
    await fireEvent.press(screen.getByRole('button', SAVE));
    expect(await screen.findByText("Couldn't save. Please try again.")).toBeTruthy();
    expect(rows()).toHaveLength(0);
    expect(screen.getByRole('checkbox', { name: 'Burping' })).toBeChecked();
    expect(mockState.left).toBe(false);
  });

  it('TC-EN03-04 leaving with choices asks "Discard this log?"; an untouched form just closes', async () => {
    await openLog();
    await fireEvent.press(screen.getByRole('button', { name: 'Close without saving' }));
    expect(mockState.left).toBe(true);

    mockState.left = false;
    await openLog();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Bloating' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Close without saving' }));
    expect(mockState.left).toBe(false);
    expect(screen.getByText('Discard this log?')).toBeTruthy();
  });
});

describe('NO HEARTBURN (Scenario 2)', () => {
  it('TC-FR03-02 TC-FR14-01 on an empty form it saves severity 0 with no tags, and Gus cheers on Saved (confetti, one buzz)', async () => {
    await openLog();
    await fireEvent.press(screen.getByRole('button', NONE));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    expect(rows()).toEqual([expect.objectContaining({ severity: 0 })]);
    expect(tagsOf(rows()[0].id)).toEqual([]);

    mockState.params = { id: rows()[0].id, kind: 'reflux' };
    await render(<SavedScreen />);
    expect(await screen.findByText('No heartburn, saved.')).toBeTruthy();
    expect(screen.getByLabelText('Gus the bean, cheering')).toBeTruthy();
    expect(screen.getAllByTestId('confetti-piece', { includeHiddenElements: true })).toHaveLength(10);
    expect(jest.mocked(Haptics.notificationAsync).mock.calls).toEqual([['success']]);
  });

  it('TC-FR03-02 with choices picked it asks first: Keep editing saves nothing and keeps them', async () => {
    await openLog();
    await fireEvent.press(screen.getByRole('radio', { name: '2, Annoying' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Burping' }));
    await fireEvent.press(screen.getByRole('button', NONE));
    expect(screen.getByText('Save no heartburn instead?')).toBeTruthy();
    expect(rows()).toHaveLength(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Keep editing' }));
    expect(rows()).toHaveLength(0);
    expect(screen.getByRole('checkbox', { name: 'Burping' })).toBeChecked();
  });

  it('TC-FR03-02 ...and confirming saves severity 0 with NO tags (the picked ones are dropped)', async () => {
    await openLog();
    await fireEvent.press(screen.getByRole('radio', { name: '2, Annoying' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Vomiting' }));
    await fireEvent.press(screen.getByRole('button', NONE));
    // The dialog's confirm button is also called "No heartburn": it's the last one.
    const buttons = screen.getAllByRole('button', NONE);
    await fireEvent.press(buttons[buttons.length - 1]);
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    expect(rows()).toEqual([expect.objectContaining({ severity: 0 })]);
    expect(tagsOf(rows()[0].id)).toEqual([]);
    const call = router.replace.mock.calls[0][0] as { params: Record<string, string> };
    expect(call.params.redFlag).toBeUndefined(); // nothing was saved, so no red flag
  });
});

describe('Red flags (Scenario 3)', () => {
  it.each(['Trouble swallowing', 'Vomiting'])('TC-FR03-03 %s -> the GP card on Saved, calm Gus', async (tag) => {
    const params = await logEpisode([tag]);
    expect(params.redFlag).toBe('1');
    mockState.params = params;
    await render(<SavedScreen />);
    expect(await screen.findByText(REFLUX_GP_TITLE)).toBeTruthy();
    expect(screen.getByText('Logged.')).toBeTruthy();
    expect(screen.queryByLabelText('Gus the bean, cheering')).toBeNull();
  });

  it('TC-FR03-03 the card shows on the form as soon as a red flag is ticked, and goes when it is unticked', async () => {
    await openLog();
    expect(screen.queryByTestId('gp-card')).toBeNull();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Nausea' }));
    expect(screen.queryByTestId('gp-card')).toBeNull();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Trouble swallowing' }));
    expect(screen.getByText(REFLUX_GP_TITLE)).toBeTruthy(); // before any severity or SAVE
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Trouble swallowing' }));
    expect(screen.queryByTestId('gp-card')).toBeNull();
  });

  it('TC-FR03-03 editing an entry with a red flag shows the card on the form (edit goes back to Today, not Saved)', async () => {
    addToday('r1', 2, ['vomiting']);
    await openLog({ editId: 'r1' });
    expect(await screen.findByText(REFLUX_GP_TITLE)).toBeTruthy();
  });

  it('TC-FR03-03 the card still shows if reading the entry back fails', async () => {
    const params = await logEpisode(['Vomiting']);
    breakReads('FROM reflux_log');
    mockState.params = params;
    await render(<SavedScreen />);
    await waitFor(() => expect(screen.getByTestId('gp-card')).toBeTruthy());
  });

  it('TC-FR03-03 TC-FR14-02 no red flag -> no card, and Gus stays calm for an episode (no confetti, no buzz)', async () => {
    const params = await logEpisode(['Nausea']);
    mockState.params = params;
    jest.mocked(Haptics.notificationAsync).mockClear();
    await render(<SavedScreen />);
    expect(await screen.findByText('Heartburn logged.')).toBeTruthy();
    expect(screen.queryByTestId('gp-card')).toBeNull();
    expect(screen.queryByLabelText('Gus the bean, cheering')).toBeNull();
    expect(screen.queryAllByTestId('confetti-piece', { includeHiddenElements: true })).toHaveLength(0);
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  });

  it('TC-FR03-03 Today: no GP card or GP words; the red-flag heartburn entry shows a hazard triangle (TalkBack hears it)', async () => {
    addToday('r1', 4, ['trouble_swallowing']);
    await render(<TodayScreen />);
    expect(await screen.findByText(/Trouble swallowing/)).toBeTruthy();
    expect(screen.queryByTestId('gp-card')).toBeNull();
    expect(screen.getByTestId('gp-warning')).toBeTruthy();
    expect(screen.queryByText(REFLUX_GP_TITLE)).toBeNull();
    expect(screen.getByLabelText(new RegExp(`^\\d.*\\. ${REFLUX_GP_TITLE}$`))).toBeTruthy();
  });
});

describe('Footer', () => {
  it.each([1, 2])('TC-FR03-07 Save, then "No heartburn" as a link under it, at font size %s too', async (fontScale) => {
    const window = Dimensions.get('window');
    Dimensions.set({ window: { ...window, fontScale } });
    await openLog();
    const save = screen.getByRole('button', { name: /^Save/ });
    const none = screen.getByRole('button', { name: 'No heartburn' });
    const buttons = screen.getAllByRole('button');
    expect(buttons.indexOf(none)).toBe(buttons.indexOf(save) + 1);
    expect(StyleSheet.flatten(none.props.style).minHeight).toBeGreaterThanOrEqual(touchTarget);
    await screen.unmount();
    Dimensions.set({ window });
  });
});

describe('The flame on top', () => {
  it('TC-FR03-08 asks first; then the picked word shows large and the flame grows with it', async () => {
    await openLog();
    expect(screen.getByText('How bad was it?')).toBeTruthy();
    const biggest = () => Math.max(...screen.getAllByTestId('flame', { includeHiddenElements: true }).map((f) => Number(f.props.height ?? f.props.bbHeight)));
    await fireEvent.press(screen.getByRole('radio', { name: '1, Mild' }));
    expect(screen.getByText('Mild')).toBeTruthy();
    const mild = biggest();
    await fireEvent.press(screen.getByRole('radio', { name: '5, Severe' }));
    expect(screen.getByText('Severe')).toBeTruthy();
    expect(biggest()).toBeGreaterThan(mild);
  });
});

describe('Chest pain (Scenario 4)', () => {
  const tick = (name: string) => fireEvent.press(screen.getByRole('checkbox', { name }));

  it('TC-FR03-04 no warning until Chest pain is ticked; then it says when to call 112 or 999; unticked, it goes', async () => {
    await openLog();
    await tick('Burning chest');
    expect(screen.queryByText(/112/)).toBeNull();
    await tick('Chest pain');
    expect(screen.getByLabelText(`${CHEST_PAIN_TITLE}. ${CHEST_PAIN_MESSAGE}`)).toBeTruthy(); // before any severity or Save
    expect(screen.queryByText(REFLUX_GP_TITLE)).toBeNull();
    await tick('Chest pain');
    expect(screen.queryByText(/112/)).toBeNull();
  });

  it('TC-FR03-04 ticking it scrolls its card into view (once); an edit that opens with one does not jump', async () => {
    const { ScrollView } = jest.requireActual<typeof import('react-native')>('react-native');
    const scrollTo = jest.spyOn(ScrollView.prototype as unknown as { scrollTo: (o: object) => void }, 'scrollTo').mockImplementation(() => {});
    const layoutCard = () =>
      fireEvent(screen.getByTestId('red-flag-note'), 'layout', { nativeEvent: { layout: { x: 0, y: 300, width: 300, height: 130 } } });
    try {
      await openLog();
      await tick('Chest pain');
      await layoutCard();
      await layoutCard(); // e.g. the phone is turned: no second jump
      expect(scrollTo).toHaveBeenCalledTimes(1);
      await screen.unmount();
      addToday('r1', 4, ['chest_pain']);
      await openLog({ editId: 'r1' });
      await screen.findByText(CHEST_PAIN_TITLE);
      await layoutCard();
      expect(scrollTo).toHaveBeenCalledTimes(1);
    } finally {
      scrollTo.mockRestore();
    }
  });

  it('TC-FR03-04 it scrolls to the card asked for, not its heading; also when that card is already there', async () => {
    const { ScrollView } = jest.requireActual<typeof import('react-native')>('react-native');
    const scrollTo = jest.spyOn(ScrollView.prototype as unknown as { scrollTo: (o: object) => void }, 'scrollTo').mockImplementation(() => {});
    const layout = (box: Parameters<typeof fireEvent>[0], y: number, height: number) =>
      fireEvent(box, 'layout', { nativeEvent: { layout: { x: 0, y, width: 300, height } } });
    const lastY = () => (scrollTo.mock.calls.at(-1)![0] as { y: number }).y;
    try {
      await openLog();
      await tick('Trouble swallowing');
      await layout(screen.getByTestId('red-flag-note'), 500, 100);
      expect(lastY()).toBe(500); // no view height reported here, so from the card's top
      await tick('Chest pain'); // both cards are laid out: chest pain, the one asked for, is shown
      const [chest, gp] = screen.getAllByTestId('red-flag-note');
      await layout(gp, 700, 100);
      expect(scrollTo).toHaveBeenCalledTimes(1);
      await layout(chest, 510, 180);
      expect(lastY()).toBe(510);
      await tick('Vomiting'); // its card is showing already, so nothing is laid out again
      expect(lastY()).toBe(700);
      expect(scrollTo).toHaveBeenCalledTimes(3);
      await tick('Nausea'); // an ordinary one never moves the form
      await tick('Vomiting'); // nor does unticking
      expect(scrollTo).toHaveBeenCalledTimes(3);
    } finally {
      scrollTo.mockRestore();
    }
  });

  it('TC-FR03-04 Chest pain, then "No heartburn": saves severity 0, and Saved keeps the card with calm Gus, no confetti or XP', async () => {
    await openLog();
    await tick('Chest pain');
    await fireEvent.press(screen.getByRole('button', NONE));
    const buttons = screen.getAllByRole('button', NONE);
    await fireEvent.press(buttons[buttons.length - 1]); // the dialog's
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    expect(rows()).toEqual([expect.objectContaining({ severity: 0 })]);
    expect(tagsOf(rows()[0].id)).toEqual([]);
    mockState.params = (router.replace.mock.calls[0][0] as { params: Record<string, string> }).params;
    await render(<SavedScreen />);
    expect(await screen.findByText('Logged.')).toBeTruthy();
    expect(screen.getByText(CHEST_PAIN_MESSAGE)).toBeTruthy();
    expect(screen.queryByLabelText('Gus the bean, cheering')).toBeNull();
    expect(screen.queryAllByTestId('confetti-piece', { includeHiddenElements: true })).toHaveLength(0);
    expect(screen.queryByText('+10 XP')).toBeNull();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  });

  it('TC-FR03-04 Saved shows it too, with calm Gus and no XP', async () => {
    mockState.params = await logEpisode(['Chest pain']);
    await render(<SavedScreen />);
    expect(await screen.findByText(CHEST_PAIN_MESSAGE)).toBeTruthy();
    expect(screen.getByText('Logged.')).toBeTruthy();
    expect(screen.queryByLabelText('Gus the bean, cheering')).toBeNull();
    expect(screen.queryByText('+10 XP')).toBeNull();
  });

  it('TC-FR03-04 with Vomiting as well: both cards, even if the entry cannot be read back', async () => {
    mockState.params = await logEpisode(['Chest pain', 'Vomiting']);
    breakReads('FROM reflux_log');
    await render(<SavedScreen />);
    expect(await screen.findByText(CHEST_PAIN_MESSAGE)).toBeTruthy();
    expect(screen.getByText(REFLUX_GP_TITLE)).toBeTruthy();
  });

  it('TC-FR03-04 Today: only the small triangle, and TalkBack hears the card\'s title', async () => {
    addToday('r1', 4, ['chest_pain']);
    await render(<TodayScreen />);
    expect(await screen.findByLabelText(new RegExp(`^\\d.*\\. ${CHEST_PAIN_TITLE}$`))).toBeTruthy();
    expect(screen.getByTestId('gp-warning')).toBeTruthy();
    expect(screen.queryByTestId('gp-card')).toBeNull();
  });

  it('TC-FR03-04 Today: with Vomiting too, TalkBack hears both titles', async () => {
    addToday('r1', 4, ['chest_pain', 'vomiting']);
    await render(<TodayScreen />);
    expect(await screen.findByLabelText(new RegExp(`^\\d.*\\. ${CHEST_PAIN_TITLE}\\. ${REFLUX_GP_TITLE}$`))).toBeTruthy();
  });
});

describe('Opening an entry to change it', () => {
  it('TC-FR06-03 says so while it loads, when it was deleted, and when it cannot be read', async () => {
    // Exactly "Save": TalkBack must not ask for a choice that isn't on the screen.
    const expectPlainSave = () => expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    await openLog({ editId: 'unknown' });
    expect(await screen.findByText("This entry was deleted, so it can't be changed.")).toBeTruthy();
    expectPlainSave();

    breakReads('FROM reflux_log r WHERE r.id = ? AND', 'hang');
    await openLog({ editId: 'x' });
    expect(screen.getByText('Loading this entry…')).toBeTruthy();
    expectPlainSave();

    breakReads('FROM reflux_log');
    await openLog({ editId: 'x' });
    expect(await screen.findByText("Couldn't load this entry.")).toBeTruthy();
    expectPlainSave();
  });
});

describe('Undo, edit and delete', () => {
  it('TC-FR06-01 Undo soft-deletes the entry (tags kept) and reopens Log heartburn pre-filled', async () => {
    const params = await logEpisode(['Burping']);
    router.replace.mockClear();
    mockState.left = false;
    mockState.params = params;
    await render(<SavedScreen />);
    await screen.findByText('Heartburn logged.');
    await fireEvent.press(screen.getByRole('button', { name: 'Logged by mistake? Undo' }));
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/log-reflux', params: { undoneId: params.id } });
    expect(rows()[0].deleted_at).not.toBeNull();
    expect(tagsOf(params.id)).toEqual(['burping']);

    await openLog({ undoneId: params.id });
    await waitFor(() => expect(screen.getByRole('radio', { name: '3, Uncomfortable' })).toBeChecked());
    expect(screen.getByRole('checkbox', { name: 'Burping' })).toBeChecked();
  });

  it('TC-FR06-03 Edit loads the entry; SAVE updates it in place (same time, no new row) and goes back', async () => {
    addToday('r1', 2, ['burping']);
    const before = rows()[0].logged_at;
    await openLog({ editId: 'r1' });
    await waitFor(() => expect(screen.getByRole('radio', { name: '2, Annoying' })).toBeChecked());
    expect(screen.getByText('Change this heartburn log')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: '5, Severe' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Burping' }));
    await fireEvent.press(screen.getByRole('button', SAVE));
    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect(rows()).toEqual([expect.objectContaining({ id: 'r1', severity: 5, logged_at: before })]);
    expect(tagsOf('r1')).toEqual([]);
  });

  it('TC-FR12-01 Today: the Heartburn button opens the form; rows read severity and tags, or "No heartburn"', async () => {
    addToday('r1', 3, ['burning_chest']);
    addToday('r2', 0);
    await render(<TodayScreen />);
    expect(await screen.findByText('Heartburn 3 · Uncomfortable')).toBeTruthy();
    expect(screen.getByText('Burning chest')).toBeTruthy();
    expect(screen.getByText('No heartburn')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /^Log heartburn,/ }));
    expect(router.push).toHaveBeenCalledWith('/log-reflux');
  });

  it('TC-FR06-03 Today: Edit on a heartburn row opens Log heartburn in edit mode', async () => {
    addToday('r1', 3);
    await render(<TodayScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: /^\d.*Heartburn 3/ })); // the row
    await fireEvent.press(screen.getByRole('button', { name: /^Edit .*Heartburn 3/ }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/log-reflux', params: { editId: 'r1' } });
  });

  it('TC-FR06-04 Today: Delete -> Delete soft-deletes a heartburn entry (row kept), gone from the list', async () => {
    addToday('r1', 3);
    await render(<TodayScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: /^\d.*Heartburn 3/ })); // the row
    await fireEvent.press(screen.getByRole('button', { name: /^Delete .*Heartburn 3/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByText('Heartburn 3 · Uncomfortable')).toBeNull());
    expect(rows()[0].deleted_at).not.toBeNull();
  });

  it("Today: if only the heartburn read fails, it says so and the rest still shows", async () => {
    breakReads('FROM reflux_log');
    await render(<TodayScreen />);
    expect(await screen.findByText("Couldn't load today's heartburn logs.")).toBeTruthy();
    expect(screen.queryByText(/Nothing is logged yet/)).toBeNull();
  });
});
