// Pure logic: make believable FAKE stool entries for development.
// Never real data (CLAUDE.md: seed data must be fake). Used by db/seed.ts
// behind the dev-only "Add 14 days of fake data" button.
import { NO_SYMPTOMS, type BristolType, type NewStool } from '@/lib/stool';

/**
 * Picks a Bristol type, weighted towards healthy (3-4) like real life.
 * `r` is a random number from 0 up to (not including) 1.
 */
function pickBristol(r: number): BristolType {
  if (r < 0.08) return 1;
  if (r < 0.18) return 2;
  if (r < 0.45) return 3;
  if (r < 0.8) return 4;
  if (r < 0.9) return 5;
  if (r < 0.96) return 6;
  return 7;
}

/**
 * Makes 1-3 fake entries per day for the `days` days ending at `end`,
 * oldest first, never in the future.
 *
 * `random` is passed in (rather than calling Math.random here) so tests can
 * pass a fixed sequence and always get the same entries.
 * Blood and black are never set: red flags would pop GP cards everywhere.
 *
 * Time O(days), space O(days) (at most 3 entries per day).
 */
export function makeSeedStools(end: Date, days: number, random: () => number): NewStool[] {
  const entries: NewStool[] = [];

  // Count backwards: 0 = the day of `end`, 1 = the day before, ...
  for (let daysAgo = days - 1; daysAgo >= 0; daysAgo--) {
    // Step back by CALENDAR days. (Subtracting 24 hours can land on the same
    // date twice when the clocks change, e.g. Ireland's last Sunday in October.)
    const day = new Date(end);
    day.setDate(end.getDate() - daysAgo);
    const perDay = 1 + Math.floor(random() * 3); // 1, 2 or 3

    for (let i = 0; i < perDay; i++) {
      // A local time between 07:00 and 20:59.
      const loggedAt = new Date(day);
      loggedAt.setHours(7 + Math.floor(random() * 14), Math.floor(random() * 60), 0, 0);
      if (loggedAt > end) continue; // today's later hours haven't happened yet

      const passed = random() >= 0.1; // about 1 in 10 is "Tried, nothing passed"
      if (!passed) {
        entries.push({
          passed: false,
          loggedAt,
          symptoms: { ...NO_SYMPTOMS, straining: random() < 0.6, pain: random() < 0.2 },
        });
        continue;
      }

      const bristolType = pickBristol(random());
      entries.push({
        passed: true,
        bristolType,
        loggedAt,
        symptoms: {
          ...NO_SYMPTOMS,
          straining: bristolType <= 2 && random() < 0.5, // hard stools: more straining
          urgency: bristolType >= 6 && random() < 0.6, // loose stools: more urgency
          pain: random() < 0.1,
          mucus: random() < 0.05,
        },
      });
    }
  }

  // Oldest first, like a real log.
  return entries.sort((a, b) => a.loggedAt.getTime() - b.loggedAt.getTime());
}
