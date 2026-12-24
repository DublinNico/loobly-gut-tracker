// Development only: fill the database with 14 days of FAKE stool entries,
// so later stages (Today timeline, streaks, charts) have something to show.
// Triggered by a button on the gallery screen; never runs on its own.
import type { SQLiteDatabase } from 'expo-sqlite';

import { insertStool } from '@/db/db';
import { makeSeedStools } from '@/lib/seedStools';

/** How many days of fake data the button adds. */
export const SEED_DAYS = 14;

/** Adds the fake entries in one transaction and returns how many were added. */
export async function seedDevData(db: SQLiteDatabase): Promise<number> {
  // Belt and braces: the button is hidden in release builds, and this refuses too.
  if (!__DEV__) throw new Error('Fake data is only for development builds.');

  const entries = makeSeedStools(new Date(), SEED_DAYS, Math.random);
  // One transaction: all ~30 rows save together (and much faster than one by one).
  await db.withTransactionAsync(async () => {
    for (const entry of entries) {
      await insertStool(db, entry);
    }
  });
  return entries.length;
}
