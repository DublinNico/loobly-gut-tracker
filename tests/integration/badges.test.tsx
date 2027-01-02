// =============================================================================
// Integration test: badges on Saved and Insights (Stage 10, FR-21 #25)
// -----------------------------------------------------------------------------
// The real screens, the real db/ functions and real SQL on an in-memory
// SQLite. Only navigation, ids, haptics and the database hook are faked.
// =============================================================================
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import InsightsScreen from '@/app/(tabs)/insights';
import SavedScreen from '@/app/saved';
import { insertMeal, insertReflux, insertStool, insertWater, saveCheckIn, softDeleteStool } from '@/db/db';
import { SQL } from '@/db/queries';
import { BADGES } from '@/lib/badges';
import { en } from '@/lib/i18n/en';
import { NO_SYMPTOMS } from '@/lib/stool';
import { createTestDb, type TestDb } from '@/tests/helpers/nodeSqliteDb';
import { palettes } from '@/theme';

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
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success' },
}));

const mockReads = jest.fn();
const db = () => mockState.db!.asExpo;
/** Noon, `n` days ago; for today midnight, so it is never in the future. */
function daysAgo(n: number) {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - n, n === 0 ? 0 : 12);
}
const addStool = (n = 0, symptoms = NO_SYMPTOMS) =>
  insertStool(db(), { passed: true, bristolType: 4, loggedAt: daysAgo(n), symptoms });

async function openSaved(id: string, extra: Record<string, string> = {}) {
  mockState.params = { id, ...extra };
  await render(<SavedScreen />);
}
/** Waits for Saved's three reads of the logged days (the streak, then the badges with and without the entry). */
async function allReadsDone() {
  await waitFor(() => expect(mockReads).toHaveBeenCalledTimes(3));
  await act(async () => {}); // and for the screen to draw the answer
}
const openInsights = () => render(<InsightsScreen />);

beforeEach(() => {
  mockState.db = createTestDb();
  mockState.params = {};
  const target = db() as unknown as { getAllAsync: (sql: string, ...rest: unknown[]) => Promise<unknown> };
  const real = target.getAllAsync.bind(target);
  mockReads.mockClear();
  target.getAllAsync = async (sql, ...rest) => {
    const rows = await real(sql, ...rest);
    if (sql === SQL.loggedDays) mockReads();
    return rows;
  };
});
afterEach(() => mockState.db!.raw.close());

describe('Saved', () => {
  it('TC-FR21-07 Scenario 1: the first log earns First log', async () => {
    await openSaved(await addStool());
    expect(within(await screen.findByTestId('new-badges')).getByText('New badge: First log')).toBeTruthy();
  });

  it('TC-FR21-07 the second log earns nothing new', async () => {
    await addStool();
    await openSaved(await addStool());
    await screen.findByTestId('reward-tiles');
    await allReadsDone();
    expect(screen.queryByTestId('new-badges')).toBeNull();
  });

  it('TC-FR21-07 a forgotten day that joins two streaks earns the 3-day streak', async () => {
    await addStool(3);
    await addStool(1);
    await openSaved(await addStool(2));
    const card = within(await screen.findByTestId('new-badges'));
    expect(card.getByText('New badge: 3-day streak')).toBeTruthy();
    expect(card.queryByText('New badge: First log')).toBeNull();
  });

  it('TC-FR21-07 never beside a GP card, but Insights still has the badge', async () => {
    await openSaved(await addStool(0, { ...NO_SYMPTOMS, blood: true }), { redFlag: '1' });
    await screen.findByTestId('gp-card');
    await allReadsDone();
    expect(screen.queryByTestId('new-badges')).toBeNull();
    await screen.unmount();
    await openInsights();
    expect(await screen.findByLabelText(/^First log, earned/)).toBeTruthy();
  });
});

describe('Insights', () => {
  it('TC-FR21-08 Scenario 2: with nothing logged every badge is there, greyed out with a padlock', async () => {
    await openInsights();
    expect(await screen.findByText(`0 of ${BADGES.length} earned`)).toBeTruthy();
    expect(screen.getAllByTestId('badge-locked', { includeHiddenElements: true })).toHaveLength(BADGES.length);
    for (const { id } of BADGES) {
      const { name } = en.badges[id];
      expect(screen.getByLabelText(new RegExp(`^${name}, locked`))).toBeTruthy();
      expect(StyleSheet.flatten(screen.getByText(name).props.style).color).toBe(palettes.light.muted);
    }
  });

  it('TC-FR21-08 one of each kind earns All-rounder, and the rest show how far along they are', async () => {
    await addStool();
    await insertMeal(db(), { mealType: 'lunch', tags: ['none_of_these'], description: '', loggedAt: daysAgo(0) });
    await insertReflux(db(), { severity: 0, tags: [], loggedAt: daysAgo(0) });
    await saveCheckIn(db(), { mood: 3, stress: null, sleepHours: null, movement: null, loggedAt: daysAgo(0) });
    await insertWater(db(), 250, daysAgo(0));
    await openInsights();
    expect(await screen.findByText(`2 of ${BADGES.length} earned`)).toBeTruthy();
    expect(screen.getByLabelText(/^All-rounder, earned/)).toBeTruthy();
    expect(StyleSheet.flatten(screen.getByText('All-rounder').props.style).color).toBe(palettes.light.text);
    expect(screen.getByText('50 of 100 XP')).toBeTruthy();
    expect(screen.getByText('Best: 1 of 7 days')).toBeTruthy();
  });

  it('TC-FR21-08 undoing the only log locks First log again', async () => {
    await softDeleteStool(db(), await addStool());
    await openInsights();
    expect(await screen.findByLabelText(/^First log, locked/)).toBeTruthy();
  });

  it('TC-FR21-08 a failed read says so instead of showing locked badges, and Try again works', async () => {
    await addStool();
    const target = db() as unknown as { getAllAsync: (sql: string, ...rest: unknown[]) => Promise<unknown> };
    const real = target.getAllAsync;
    // Only the badges' read: the chart above them has its own (insights.test.tsx).
    target.getAllAsync = (sql, ...rest) =>
      sql === SQL.loggedDays ? Promise.reject(new Error('disk I/O error')) : real(sql, ...rest);
    await openInsights();
    expect(await screen.findByText("Couldn't load your badges.")).toBeTruthy();
    expect(screen.queryByText('First log')).toBeNull();
    target.getAllAsync = real;
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByLabelText(/^First log, earned/)).toBeTruthy();
    expect(screen.queryByText("Couldn't load your badges.")).toBeNull();
  });
});
