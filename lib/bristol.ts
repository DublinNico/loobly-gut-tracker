// The Bristol stool scale as data: one source of truth for the Log stool
// screen, the Saved message and (later) Insights. Pure: no React, no database.
//
// CLAUDE.md: 1–2 = constipated, 3–4 = healthy, 5 = soft, 6–7 = diarrhoea.
import type { T } from '@/lib/i18n/translate';
import type { BristolType } from '@/lib/stool';

/** Which part of the scale a type falls in. A union: only these 4 values exist. */
export type Zone = 'constipated' | 'healthy' | 'soft' | 'diarrhoea';

/** One row of the scale. */
export type BristolInfo = {
  type: BristolType;
  zone: Zone;
};

/** All 7 types, in order. `readonly` so no code can change the scale by accident. */
export const BRISTOL_TYPES: readonly BristolInfo[] = [
  { type: 1, zone: 'constipated' },
  { type: 2, zone: 'constipated' },
  { type: 3, zone: 'healthy' },
  { type: 4, zone: 'healthy' },
  { type: 5, zone: 'soft' },
  { type: 6, zone: 'diarrhoea' },
  { type: 7, zone: 'diarrhoea' },
];

/** A type in plain words, e.g. "Smooth and soft". O(1). */
export function bristolLabel(t: T, type: BristolType): string {
  return t(`bristol.type${type}`);
}

/** Which zone a type is in. O(1): the array index is type - 1. */
export function zoneOf(type: BristolType): Zone {
  return BRISTOL_TYPES[type - 1].zone;
}
