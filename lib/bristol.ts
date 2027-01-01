// The Bristol stool scale as data: one source of truth for the Log stool
// screen, the Saved message and (later) Insights. Pure: no React, no database.
//
// CLAUDE.md: 1–2 = constipated, 3–4 = healthy, 5 = soft, 6–7 = diarrhoea.
import type { BristolType } from '@/lib/stool';
import type { Tone } from '@/theme';

/** Which part of the scale a type falls in. A union: only these 4 values exist. */
export type Zone = 'constipated' | 'healthy' | 'soft' | 'diarrhoea';

/** One row of the scale. */
export type BristolInfo = {
  type: BristolType;
  /** Plain-English description, shown after "Type N:". */
  label: string;
  zone: Zone;
};

/** All 7 types, in order. `readonly` so no code can change the scale by accident. */
export const BRISTOL_TYPES: readonly BristolInfo[] = [
  { type: 1, label: 'Hard lumps', zone: 'constipated' },
  { type: 2, label: 'Lumpy sausage', zone: 'constipated' },
  { type: 3, label: 'Cracked sausage', zone: 'healthy' },
  { type: 4, label: 'Smooth and soft', zone: 'healthy' },
  { type: 5, label: 'Soft blobs', zone: 'soft' },
  { type: 6, label: 'Mushy, fluffy', zone: 'diarrhoea' },
  { type: 7, label: 'Watery', zone: 'diarrhoea' },
];

/** The zone's name as shown to the user. */
export const ZONE_LABEL: Record<Zone, string> = {
  constipated: 'Constipated',
  healthy: 'Healthy',
  soft: 'Soft',
  diarrhoea: 'Diarrhoea',
};

/** Each zone's colour meaning (docs/REDESIGN.md): gold, mint, or blue for soft and loose. */
export const ZONE_TONE: Record<Zone, Tone> = {
  constipated: 'gold',
  healthy: 'mint',
  soft: 'blue',
  diarrhoea: 'blue',
};

/** Which zone a type is in. O(1): the array index is type - 1. */
export function zoneOf(type: BristolType): Zone {
  return BRISTOL_TYPES[type - 1].zone;
}

/** The full row for a type, e.g. for its label. O(1). */
export function bristolInfo(type: BristolType): BristolInfo {
  return BRISTOL_TYPES[type - 1];
}
