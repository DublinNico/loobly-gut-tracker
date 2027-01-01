// =============================================================================
// components/LogIcon.tsx: the small picture for each kind of log
// -----------------------------------------------------------------------------
// Simple strokes, readable at 24px. Decorative: the words beside it say the same.
// =============================================================================
import Svg, { Path, Circle } from 'react-native-svg';

import { useTheme } from '@/hooks/useTheme';
import type { ColorName } from '@/theme';

export type LogIconName = 'stool' | 'meal' | 'heartburn' | 'water' | 'mood' | 'tick';

const PATH: Record<LogIconName, string> = {
  stool: 'M5 15C8 7 11 7 13 11.5S18 16 19.5 9.5',
  meal: 'M8 21V3M4.5 3v5a3.5 3.5 0 0 0 7 0V3M16.5 21V3c-2.5 1-3.5 4-3.5 7 0 2 1.5 3 3.5 3',
  heartburn: 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z',
  water: 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z',
  mood: 'M8 14s1.5 2 4 2 4-2 4-2M9 9.5h.01M15 9.5h.01',
  tick: 'M5 12.5l4.5 4.5L19 7.5',
};

export function LogIcon({ icon, size = 24, color = 'text' }: { icon: LogIconName; size?: number; color?: ColorName }) {
  const { colors } = useTheme();
  const line = {
    stroke: colors[color],
    strokeWidth: icon === 'tick' ? 3 : icon === 'stool' ? 4.5 : 2.4,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    fill: 'none',
  } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      {icon === 'mood' ? <Circle cx={12} cy={12} r={9} {...line} /> : null}
      <Path d={PATH[icon]} {...line} />
    </Svg>
  );
}
