// "See those meals", through the real screen on a real SQLite (Stage 11b, FR-16 #20).
import { afterEach, beforeEach, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import PatternMealsScreen from '@/app/pattern-meals';
import { insertMeal, softDeleteMeal } from '@/db/db';
import { createTestDb, type TestDb } from '@/tests/helpers/nodeSqliteDb';

const mockState: { db: TestDb | null; tag: string } = { db: null, tag: 'dairy' };
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockState.db!.asExpo }));
jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react') as typeof import('react');
  return {
    router: { push: jest.fn(), back: jest.fn() },
    useLocalSearchParams: () => ({ tag: mockState.tag }),
    useFocusEffect: (effect: () => void) => React.useEffect(effect, [effect]),
  };
});
jest.mock('@/db/key', () => ({ DB_KEY_PATTERN: /^[0-9a-f]{64}$/, getOrCreateDbKey: jest.fn() }));
let mockUuid = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${++mockUuid}` }));

const db = () => mockState.db!.asExpo;
const meal = (day: number, description: string, tags: Parameters<typeof insertMeal>[1]['tags']) =>
  insertMeal(db(), { mealType: 'lunch', tags, description, loggedAt: new Date(2026, 11, day, 13) });

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 31, 18), doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'performance', 'hrtime', 'requestAnimationFrame', 'cancelAnimationFrame'] });
  mockState.db = createTestDb();
  mockState.tag = 'dairy';
});
afterEach(() => {
  mockState.db!.raw.close();
  jest.useRealTimers();
});

it('TC-FR16-05 lists the live meals with that tag from the last 90 days, newest first, each a card with its day', async () => {
  await meal(28, 'yoghurt', ['dairy']);
  await meal(30, 'pizza', ['dairy', 'spicy']);
  await meal(30, 'salad', ['fruit']);
  await softDeleteMeal(db(), await meal(29, 'undone', ['dairy']));
  // 90 days with today is from 3 October (BVA: the day before is out).
  await insertMeal(db(), { mealType: 'lunch', tags: ['dairy'], description: 'oldest', loggedAt: new Date(2026, 9, 3, 13) });
  await insertMeal(db(), { mealType: 'lunch', tags: ['dairy'], description: 'too old', loggedAt: new Date(2026, 9, 2, 13) });
  await render(<PatternMealsScreen />);
  await screen.findByText('3 meals in the last 90 days');
  expect(screen.getByRole('header', { name: 'Meals tagged “Dairy”' })).toBeTruthy();
  const cards = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel as string);
  expect(cards.slice(1)).toEqual([
    'Yesterday, 13:00, Lunch, Dairy, Spicy · pizza',
    'Monday 28 December, 13:00, Lunch, Dairy · yoghurt',
    'Saturday 3 October, 13:00, Lunch, Dairy · oldest',
  ]);
  // The pills show the other tags only.
  expect(screen.getByText('Spicy')).toBeTruthy();
  expect(screen.queryByText('Dairy')).toBeNull();
});

it('TC-FR16-05 a meal can be edited, or deleted after asking', async () => {
  const id = await meal(30, 'pizza', ['dairy']);
  await render(<PatternMealsScreen />);
  await fireEvent.press(await screen.findByRole('button', { name: /pizza/ }));
  await fireEvent.press(screen.getByRole('button', { name: /^Edit/ }));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/log-meal', params: { editId: id } });
  await fireEvent.press(screen.getByRole('button', { name: /^Delete/ }));
  await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
  expect(await screen.findByText('No meals with this tag in the last 90 days.')).toBeTruthy();
  const row = mockState.db!.raw.prepare('SELECT deleted_at FROM meal_log WHERE id = ?').get(id) as { deleted_at: string | null };
  expect(row.deleted_at).not.toBeNull(); // a soft delete
});

it('TC-FR16-05 an unknown tag has no meals, and Close goes back', async () => {
  mockState.tag = 'nonsense';
  await render(<PatternMealsScreen />);
  expect(await screen.findByText('No meals with this tag in the last 90 days.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Close the meals' }));
  expect(router.back).toHaveBeenCalled();
});

it('TC-FR16-05 a failed read says so, and "Try again" works', async () => {
  await meal(30, 'pizza', ['dairy']);
  const target = db() as unknown as { getAllAsync: unknown };
  const real = target.getAllAsync;
  target.getAllAsync = async () => {
    throw new Error('disk');
  };
  await render(<PatternMealsScreen />);
  expect(await screen.findByText("Couldn't load these meals.")).toBeTruthy();
  target.getAllAsync = real;
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('button', { name: /pizza/ })).toBeTruthy();
});
