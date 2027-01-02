// Pure logic: FAKE lunches, heartburn logs and check-ins for development, so the
// numbers and the pattern on Insights have something to show. Used by db/seed.ts.
// Made up on purpose: heartburn follows 6 of 7 dairy lunches, and 1 of 6 others.
import type { NewCheckIn } from '@/lib/checkIn';
import type { NewMeal } from '@/lib/meal';
import type { NewReflux } from '@/lib/reflux';

/** The 13 days before `end`, never today (its later hours haven't happened yet). O(1): always 13 days. */
export function makeSeedPattern(end: Date): { meals: NewMeal[]; reflux: NewReflux[]; checkIns: NewCheckIn[] } {
  const meals: NewMeal[] = [];
  const reflux: NewReflux[] = [];
  const checkIns: NewCheckIn[] = [];
  for (let daysAgo = 13; daysAgo >= 1; daysAgo--) {
    // By calendar day, so a clock change can't skip or repeat one.
    const at = (hour: number, minute = 0) =>
      new Date(end.getFullYear(), end.getMonth(), end.getDate() - daysAgo, hour, minute);
    const dairy = daysAgo % 2 === 1;
    const heartburn = dairy ? daysAgo !== 13 : daysAgo === 12;
    meals.push({ loggedAt: at(13), mealType: 'lunch', tags: [dairy ? 'dairy' : 'fruit'], description: null });
    reflux.push(heartburn ? { loggedAt: at(14, 30), severity: 2, tags: [] } : { loggedAt: at(20), severity: 0, tags: [] });
    checkIns.push({ loggedAt: at(21), mood: 4, stress: null, sleepHours: 6.5 + (daysAgo % 4) * 0.5, movement: null });
  }
  return { meals, reflux, checkIns };
}
