/**
 * @jest-environment node
 */
// Meal favourites through the real db.ts functions on SQLite (Stage 5b,
// FR-02 Scenario 2). Only expo-crypto (ids) and the key store are faked.
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import {
  favouriteFromMeal,
  getLiveMeal,
  insertMeal,
  listFavourites,
  listRecentMeals,
  logFavourite,
  logMealAgain,
  removeFavourite,
  softDeleteMeal,
} from '@/db/db';
import type { NewMeal } from '@/lib/meal';
import { createTestDb, type TestDb } from '@/tests/helpers/nodeSqliteDb';

jest.mock('@/db/key', () => ({ DB_KEY_PATTERN: /^[0-9a-f]{64}$/, getOrCreateDbKey: jest.fn() }));
let mockUuid = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${++mockUuid}` }));

let t: TestDb;
beforeEach(() => {
  t = createTestDb();
});
afterEach(() => t.raw.close());

const meal = (over: Partial<NewMeal> = {}): NewMeal => ({
  loggedAt: new Date('2026-12-28T08:00:00.000Z'),
  mealType: 'breakfast',
  tags: ['dairy', 'fruit'],
  description: 'Porridge & banana',
  ...over,
});
const count = (table: string) => (t.raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;

describe('saving a favourite with a meal (TC-FR02-06)', () => {
  it('saves the meal AND the favourite (named by the description, same type and tags)', async () => {
    await insertMeal(t.asExpo, meal(), { saveAsFavourite: true });
    expect(count('meal_log')).toBe(1);
    expect(await listFavourites(t.asExpo)).toEqual([
      { id: expect.any(String), name: 'Porridge & banana', mealType: 'breakfast', tags: ['dairy', 'fruit'] },
    ]);
  });

  it('without the toggle, or without a description, no favourite is saved', async () => {
    await insertMeal(t.asExpo, meal());
    await insertMeal(t.asExpo, meal({ description: null }), { saveAsFavourite: true });
    expect(count('meal_log')).toBe(2);
    expect(count('meal_favourite')).toBe(0);
  });

  it('the same name (any case) AND type again updates that favourite instead of adding a copy', async () => {
    await insertMeal(t.asExpo, meal(), { saveAsFavourite: true });
    await insertMeal(t.asExpo, meal({ description: 'porridge & BANANA', tags: ['mint'] }), { saveAsFavourite: true });
    const favs = await listFavourites(t.asExpo);
    expect(favs).toHaveLength(1);
    expect(favs[0]).toMatchObject({ name: 'Porridge & banana', mealType: 'breakfast', tags: ['mint'] });
  });

  it('the same name with a different type is a separate favourite (nothing overwritten unseen)', async () => {
    await insertMeal(t.asExpo, meal({ description: 'Toast', tags: ['gluten', 'dairy'] }), { saveAsFavourite: true });
    await insertMeal(t.asExpo, meal({ description: 'toast', mealType: 'snack', tags: [] }), { saveAsFavourite: true });
    const favs = await listFavourites(t.asExpo);
    expect(favs.map((f) => [f.name, f.mealType, f.tags])).toEqual(
      expect.arrayContaining([
        ['Toast', 'breakfast', ['dairy', 'gluten']],
        ['toast', 'snack', []],
      ]),
    );
    expect(favs).toHaveLength(2);
  });

  it('if saving the favourite fails, the meal is not saved either (one transaction)', async () => {
    const db = t.asExpo as unknown as { runAsync: (sql: string, ...r: unknown[]) => Promise<unknown> };
    const real = db.runAsync.bind(db);
    db.runAsync = (sql, ...r) => (sql.includes('meal_favourite_tag') ? Promise.reject(new Error('disk full')) : real(sql, ...r));
    await expect(insertMeal(t.asExpo, meal(), { saveAsFavourite: true })).rejects.toThrow('disk full');
    expect(count('meal_log')).toBe(0);
    expect(count('meal_favourite')).toBe(0);
  });
});

describe('the favourites list (TC-FR02-06)', () => {
  it('most recently used first, removed ones hidden, at most 3', async () => {
    for (let i = 1; i <= 12; i++) {
      await insertMeal(t.asExpo, meal({ description: `Meal ${i}` }), { saveAsFavourite: true });
      // Saving stamps "now"; spread the times so the order is certain.
      t.raw
        .prepare('UPDATE meal_favourite SET last_used_at = ? WHERE name = ?')
        .run(`2000-01-01T10:${String(i).padStart(2, '0')}:00.000Z`, `Meal ${i}`);
    }
    const top = await listFavourites(t.asExpo);
    expect(top).toHaveLength(3);
    expect(top[0].name).toBe('Meal 12');
    await removeFavourite(t.asExpo, top[0].id);
    const after = await listFavourites(t.asExpo);
    expect(after.map((f) => f.name)).not.toContain('Meal 12');
    expect(after[0].name).toBe('Meal 11');
  });
});

describe('one-tap logging (TC-FR02-07)', () => {
  it('copies the favourite into a new meal at the given time and moves it to the top', async () => {
    await insertMeal(t.asExpo, meal(), { saveAsFavourite: true });
    await insertMeal(t.asExpo, meal({ description: 'Toast' }), { saveAsFavourite: true });
    // Fixed times: Porridge used longest ago, so it starts second.
    t.raw.prepare("UPDATE meal_favourite SET last_used_at = '2000-01-01T00:00:00.000Z' WHERE name = 'Porridge & banana'").run();
    t.raw.prepare("UPDATE meal_favourite SET last_used_at = '2000-01-02T00:00:00.000Z' WHERE name = 'Toast'").run();
    const [, porridge] = await listFavourites(t.asExpo);
    expect(porridge.name).toBe('Porridge & banana');

    const at = new Date('2026-12-29T07:30:00.000Z');
    const id = await logFavourite(t.asExpo, porridge.id, at);
    expect(await getLiveMeal(t.asExpo, id!)).toMatchObject({
      loggedAt: at.toISOString(),
      mealType: 'breakfast',
      description: 'Porridge & banana',
      tags: ['dairy', 'fruit'],
    });
    expect((await listFavourites(t.asExpo))[0].name).toBe('Porridge & banana');
  });

  it('a removed favourite logs nothing and returns null', async () => {
    await insertMeal(t.asExpo, meal(), { saveAsFavourite: true });
    const [fav] = await listFavourites(t.asExpo);
    await removeFavourite(t.asExpo, fav.id);
    expect(await logFavourite(t.asExpo, fav.id)).toBeNull();
    expect(count('meal_log')).toBe(1); // only the original meal
  });

  it('removing or changing a favourite never changes meals already logged from it', async () => {
    await insertMeal(t.asExpo, meal(), { saveAsFavourite: true });
    const [fav] = await listFavourites(t.asExpo);
    const id = await logFavourite(t.asExpo, fav.id);
    // Same name AND type, new tags: this UPDATES that favourite (name + type match).
    await insertMeal(t.asExpo, meal({ tags: ['mint'] }), { saveAsFavourite: true });
    expect((await listFavourites(t.asExpo))[0]).toMatchObject({ id: fav.id, tags: ['mint'] });
    await removeFavourite(t.asExpo, fav.id);
    expect(await getLiveMeal(t.asExpo, id!)).toMatchObject({ mealType: 'breakfast', tags: ['dairy', 'fruit'] });
    expect(t.raw.prepare('SELECT deleted_at FROM meal_favourite').get()).toEqual({ deleted_at: expect.any(String) });
  });

  it('if logging fails part-way, nothing is saved', async () => {
    await insertMeal(t.asExpo, meal(), { saveAsFavourite: true });
    const [fav] = await listFavourites(t.asExpo);
    const db = t.asExpo as unknown as { runAsync: (sql: string, ...r: unknown[]) => Promise<unknown> };
    const real = db.runAsync.bind(db);
    db.runAsync = (sql, ...r) => (sql.includes('INSERT INTO meal_tag') ? Promise.reject(new Error('disk full')) : real(sql, ...r));
    await expect(logFavourite(t.asExpo, fav.id)).rejects.toThrow('disk full');
    expect(count('meal_log')).toBe(1);
  });
});

describe('recent meals (TC-FR02-09)', () => {
  /** Logs a meal at a fixed time, so the order is certain. */
  async function logAt(minute: number, over: Partial<NewMeal> = {}) {
    const id = await insertMeal(t.asExpo, meal(over));
    t.raw.prepare('UPDATE meal_log SET logged_at = ? WHERE id = ?').run(`2000-01-01T10:${String(minute).padStart(2, '0')}:00.000Z`, id);
    return id;
  }

  it('the newest of each DIFFERENT described meal, newest first; same name (any case), type and tags = one', async () => {
    await logAt(1, { description: 'Porridge & banana' });
    await logAt(2, { description: 'Toast', mealType: 'snack', tags: [] });
    const newest = await logAt(3, { description: 'porridge & BANANA', tags: ['fruit', 'dairy'] }); // same meal
    await logAt(4, { description: 'Porridge & banana', mealType: 'lunch' }); // different type
    const recent = await listRecentMeals(t.asExpo);
    expect(recent.map((r) => [r.name, r.mealType])).toEqual([
      ['Porridge & banana', 'lunch'],
      ['porridge & BANANA', 'breakfast'],
      ['Toast', 'snack'],
    ]);
    expect(recent[1].id).toBe(newest);
  });

  it('leaves out meals with no description, undone meals and ones already a favourite; at most 3', async () => {
    await logAt(1, { description: null });
    const undone = await logAt(2, { description: 'Undone curry' });
    await softDeleteMeal(t.asExpo, undone);
    await insertMeal(t.asExpo, meal({ description: 'Fav soup' }), { saveAsFavourite: true });
    for (let i = 10; i < 17; i++) await logAt(i, { description: `Meal ${i}` });
    const names = (await listRecentMeals(t.asExpo)).map((r) => r.name);
    expect(names).toEqual(['Meal 16', 'Meal 15', 'Meal 14']);
    expect(names).not.toContain('Undone curry');
    expect(names).not.toContain('Fav soup');
  });

  it('logMealAgain copies a past meal into a new one now; an undone meal logs nothing', async () => {
    const past = await logAt(1);
    const at = new Date('2026-12-29T08:00:00.000Z');
    const id = await logMealAgain(t.asExpo, past, at);
    expect(await getLiveMeal(t.asExpo, id!)).toMatchObject({
      loggedAt: at.toISOString(),
      mealType: 'breakfast',
      description: 'Porridge & banana',
      tags: ['dairy', 'fruit'],
    });
    await softDeleteMeal(t.asExpo, past);
    expect(await logMealAgain(t.asExpo, past)).toBeNull();
    expect(count('meal_log')).toBe(2);
  });

  it('a favourite hides only the recent meal with the same name AND type', async () => {
    await insertMeal(t.asExpo, meal({ description: 'Porridge' }), { saveAsFavourite: true }); // Breakfast favourite
    await logAt(5, { description: 'Porridge', mealType: 'lunch' });
    const recent = await listRecentMeals(t.asExpo);
    expect(recent.map((r) => [r.name, r.mealType])).toEqual([['Porridge', 'lunch']]);
  });

  it('favouriteFromMeal turns a past meal into a favourite, which then leaves Recent', async () => {
    const past = await logAt(1);
    expect(await favouriteFromMeal(t.asExpo, past)).toBe(true);
    expect(await listFavourites(t.asExpo)).toEqual([
      { id: expect.any(String), name: 'Porridge & banana', mealType: 'breakfast', tags: ['dairy', 'fruit'] },
    ]);
    expect(await listRecentMeals(t.asExpo)).toEqual([]);
    await softDeleteMeal(t.asExpo, past);
    expect(await favouriteFromMeal(t.asExpo, past)).toBe(false);
  });
});
