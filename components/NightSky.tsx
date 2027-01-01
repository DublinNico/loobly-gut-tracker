// =============================================================================
// components/NightSky.tsx: a moon and a few still stars behind Gus, in dark mode
// -----------------------------------------------------------------------------
// Decoration only. Nothing moves or twinkles, and it can't be tapped.
// =============================================================================
import { StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/hooks/useTheme';

/** Each star: how far across (of the width) and down (of the height), and its radius in dp. */
const STARS = [
  [0.095, 0.15, 2.6],
  [0.24, 0.07, 2.2],
  [0.175, 0.46, 2.2],
  [0.115, 0.84, 2.6],
  [0.805, 0.05, 2.2],
  [0.92, 0.5, 2.6],
  [0.86, 0.84, 2.2],
] as const;

export function NightSky({ height }: { height: number }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  return (
    <Svg width={width} height={height} style={styles.sky} pointerEvents="none" aria-hidden testID="night-sky">
      {STARS.map(([x, y, r]) => (
        <Circle key={`${x}-${y}`} cx={x * width} cy={y * height} r={r} fill={colors.white} />
      ))}
      <Path
        transform={`translate(${0.77 * width} ${0.16 * height})`}
        d="M21 0A23 23 0 1 0 45.5 28.5A18.5 18.5 0 0 1 21 0z"
        fill={colors.yellow}
      />
    </Svg>
  );
}

const styles = StyleSheet.create({ sky: { position: 'absolute', top: 0, alignSelf: 'center' } });
