// Stool log types: the shape of a stool entry in app code.
// Kept in lib/ (pure, no database) so screens, db/ and pure logic can all share them.

/** Bristol stool scale: 1-2 constipated, 3-4 healthy, 5 soft, 6-7 diarrhoea. */
export type BristolType = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** The symptom checkboxes on Log stool. All optional ticks, default false. */
export type StoolSymptoms = {
  straining: boolean;
  pain: boolean;
  urgency: boolean;
  /** Red flag: shows the "see your GP" card (Stage 3). */
  blood: boolean;
  mucus: boolean;
  /** Red flag: black, tarry stool. */
  black: boolean;
};

/** Every symptom unticked: a handy starting value. */
export const NO_SYMPTOMS: StoolSymptoms = {
  straining: false,
  pain: false,
  urgency: false,
  blood: false,
  mucus: false,
  black: false,
};

/** The fields every new stool entry has, whichever kind it is. */
type NewStoolBase = {
  /** When it happened (usually "now"). Stored as UTC text. */
  loggedAt: Date;
  symptoms: StoolSymptoms;
  note?: string;
};

/**
 * A new stool entry, before it's saved.
 *
 * This is a "discriminated union": `passed` decides which shape is allowed.
 * - passed: true  -> a bowel movement, MUST have a Bristol type
 * - passed: false -> "Tried, nothing passed", must NOT have one
 * TypeScript refuses `{ passed: false, bristolType: 4 }` before the app even
 * runs, and the database's CHECK rule refuses it again as a safety net.
 */
export type NewStool =
  | (NewStoolBase & { passed: true; bristolType: BristolType })
  | (NewStoolBase & { passed: false; bristolType?: never });
