// =============================================================================
// components/BristolIcon.tsx: the little drawing for each Bristol type
// -----------------------------------------------------------------------------
// Ported from the LogStool wireframe (Loobly Wireframes design). Simple
// shapes, readable at small sizes, filled in the type's zone colour.
// DECORATIVE: hidden from screen readers, because the row's text already
// says "Type 4: Smooth and soft, Healthy".
// =============================================================================

import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ZONE_STYLE, zoneOf } from '@/lib/bristol';
import type { BristolType } from '@/lib/stool';
import { colors } from '@/theme';

// One smooth sausage shape, shared by types 3 and 4.
const SAUSAGE = 'M6 7h16a5 5 0 0 1 0 10H6a5 5 0 0 1 0-10z';

/** The shape for each type (viewBox 0 0 28 24), plus optional white crack lines. */
const SHAPES: Record<BristolType, { d: string; cracks?: string }> = {
  1: { d: 'M2 12a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0zM10.5 9a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0zM19 14a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0z' },
  2: { d: 'M1 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0zM7 11a5 5 0 1 0 10 0a5 5 0 1 0-10 0zM13 13a5 5 0 1 0 10 0a5 5 0 1 0-10 0zM17 11a5 5 0 1 0 10 0a5 5 0 1 0-10 0z' },
  3: { d: SAUSAGE, cracks: 'M9 7v3M14 17v-3M19 7v3' },
  4: { d: SAUSAGE },
  5: { d: 'M2 13a4 3.5 0 1 0 8 0a4 3.5 0 1 0-8 0zM10 10a4 3.5 0 1 0 8 0a4 3.5 0 1 0-8 0zM18 14a4 3.5 0 1 0 8 0a4 3.5 0 1 0-8 0z' },
  6: { d: 'M3 15c0-4 3-5 5-4 1-3 5-4 7-2 2-2 6-1 6 2 3 0 5 2 4 5-1 2-3 2-5 2H7c-3 0-4-1-4-3z' },
  7: { d: 'M2 17c0-2 5-3 12-3s12 1 12 3-5 3-12 3S2 19 2 17zM9 8c0 2-1 3-2 3s-2-1-2-3 2-4 2-4 2 2 2 4zM21 6c0 2-1 3-2 3s-2-1-2-3 2-4 2-4 2 2 2 4z' },
};

type BristolIconProps = {
  type: BristolType;
  /** Width in dp; height follows the drawing's 28:24 shape. */
  size?: number;
};

export function BristolIcon({ type, size = 44 }: BristolIconProps) {
  const { d, cracks } = SHAPES[type];
  return (
    // Decorative: aria-hidden hides it from screen readers (the row's label
    // describes it). One prop that works on Android, iOS and web (review
    // fix F); it goes on a View because an <svg> on web doesn't take it.
    <View aria-hidden testID={`bristol-icon-${type}`}>
      <Svg width={size} height={(size * 24) / 28} viewBox="0 0 28 24">
        <Path d={d} fill={colors[ZONE_STYLE[zoneOf(type)].fill]} />
        {cracks && <Path d={cracks} fill="none" stroke={colors.white} strokeWidth={1.6} strokeLinecap="round" />}
      </Svg>
    </View>
  );
}
