// Development only: fill the database with 14 days of FAKE entries,
// so later stages (Today timeline, streaks, charts) have something to show.
// Triggered by a button on the gallery screen; never runs on its own.
import type { SQLiteDatabase } from 'expo-sqlite';

import { getCheckInForDay, insertMeal, insertReflux, insertStool, saveCheckIn } from '@/db/db';
import { makeSeedPattern } from '@/lib/seedPattern';
import { makeSeedStools } from '@/lib/seedStools';
import { dayRange } from '@/lib/today';

/** How many days of fake data the button adds. */
export const SEED_DAYS = 14;

/** Adds the fake entries and returns how many were added. The stools go in one transaction; each of the others has its own. */
export async function seedDevData(db: SQLiteDatabase): Promise<number> {
  // Belt and braces: the button is hidden in release builds, and this refuses too.
  if (!__DEV__) throw new Error('Fake data is only for development builds.');

  const now = new Date();
  const entries = makeSeedStools(now, SEED_DAYS, Math.random);
  // One transaction: all ~30 rows save together (and much faster than one by one).
  await db.withTransactionAsync(async () => {
    for (const entry of entries) {
      await insertStool(db, entry);
    }
  });
  // For the numbers and Gus's pattern on Insights.
  const { meals, reflux, checkIns } = makeSeedPattern(now);
  for (const meal of meals) await insertMeal(db, meal);
  for (const log of reflux) await insertReflux(db, log);
  let added = entries.length + meals.length + reflux.length;
  for (const checkIn of checkIns) {
    // One a day: never change one that's there already.
    if (await getCheckInForDay(db, dayRange(checkIn.loggedAt))) continue;
    await saveCheckIn(db, checkIn);
    added++;
  }
  return added;
}
