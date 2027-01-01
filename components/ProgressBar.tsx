// =============================================================================
// components/ProgressBar.tsx — a coloured bar showing progress towards a goal
// -----------------------------------------------------------------------------
// Example: "Drink 2 L water" at 1.2 litres -> a blue bar 60% full.
//
// The maths (how full?) lives in lib/progress.ts so it can be unit tested
// without rendering anything. This file only draws the result.
// =============================================================================

import { View } from 'react-native';

import { makeStyles, useTheme } from '@/hooks/useTheme';
import { progressFraction } from '@/lib/progress';
import { radii, type ColorName } from '@/theme';

type ProgressBarProps = {
  /** How much is done, e.g. 1.2 (litres) or 2 (meals). null = not known (an empty bar, and no number for TalkBack). */
  value: number | null;
  /** The goal, e.g. 2 (litres) or 3 (meals). */
  max: number;
  /** Fill colour, e.g. 'blue' for water. The empty part is always `track`. */
  color: ColorName;
  /** What screen readers announce, e.g. "Water, 1.2 of 2 litres". */
  accessibilityLabel: string;
};

export function ProgressBar({ value, max, color, accessibilityLabel }: ProgressBarProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  // 0…1, safe for bad data (see lib/progress.ts).
  const fraction = value === null ? 0 : progressFraction(value, max);

  return (
    <View
      style={styles.track}
      // `accessible` makes the bar ONE element for screen readers (TalkBack).
      // Without it, a plain View is skipped and the role below is never read.
      accessible
      // Accessibility: announced as a progress bar with its current value.
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      // Screen readers need whole numbers, so we report it as a percentage.
      // Not known: no number at all (never a made-up 0%); the label says why.
      accessibilityValue={value === null ? undefined : { min: 0, max: 100, now: Math.round(fraction * 100) }}>
      {/* The fill: its width is the fraction as a percentage, e.g. '60%'. */}
      <View style={[styles.fill, { width: `${fraction * 100}%`, backgroundColor: colors[color] }]} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  track: {
    height: 14,
    borderRadius: radii.pill, // half the height = fully rounded ends
    backgroundColor: colors.track,
    overflow: 'hidden', // keeps the fill's corners inside the rounded track
  },
  fill: {
    height: '100%',
    borderRadius: radii.pill,
  },
}));
