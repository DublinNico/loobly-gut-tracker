// =============================================================================
// components/GoalRing.tsx: the ring on the Daily goals card
// -----------------------------------------------------------------------------
// One equal part per goal: its colour when it's done, the empty track colour
// when it isn't. Decorative: the words beside it say the same.
// =============================================================================
import { useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/hooks/useTheme';
import { ringArcs } from '@/lib/ring';
import type { ColorName } from '@/theme';

/** The ring's share of the screen's width, up to its size in the design. */
const SHARE = 0.35;
const MAX_SIZE = 150;
// In the drawing's own units (100 wide).
const THICKNESS = 18;
const GAP_DEGREES = 3;

export function GoalRing({ parts }: { parts: readonly { key: string; done: boolean; color: ColorName }[] }) {
  const { colors } = useTheme();
  const size = Math.min(MAX_SIZE, useWindowDimensions().width * SHARE);
  const arcs = ringArcs(parts.length, 50, (100 - THICKNESS) / 2, GAP_DEGREES);
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      {parts.map((part, i) => (
        <Path
          key={part.key}
          testID={`ring-${part.key}`}
          d={arcs[i]}
          stroke={colors[part.done ? part.color : 'track']}
          strokeWidth={THICKNESS}
          fill="none"
        />
      ))}
    </Svg>
  );
}
