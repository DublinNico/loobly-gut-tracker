// =============================================================================
// components/gallery/GalleryParts.tsx — helpers for the TEMPORARY component
// gallery on the Today tab (app/(tabs)/index.tsx)
// -----------------------------------------------------------------------------
// They live here, not in app/, because Expo Router treats every file in app/
// as a screen. Non-route code (components, hooks, utils) belongs outside app/
// (AGENTS.md). Delete this folder when the real Today screen arrives (Stage 4).
// =============================================================================

import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { ProgressBar } from '@/components/ProgressBar';
import { spacing, typeScale, type ColorName } from '@/theme';

/** A titled group. Big gap between sections, small gap inside one. */
export function GallerySection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText weight="black" style={styles.sectionTitle}>
        {title}
      </AppText>
      {children}
    </View>
  );
}

type GalleryGoalProps = {
  /** e.g. "Drink 2 L water" */
  label: string;
  /** How much is done, e.g. 1.2 */
  value: number;
  /** The goal, e.g. 2 */
  max: number;
  /** What the row shows on the right; default "value/max", e.g. "2/3". Water passes "1.2 L / 2 L" (as Today). */
  shown?: string;
  /** Bar colour. */
  color: ColorName;
};

/** One goal row: label + "value/max" on top, progress bar underneath. */
export function GalleryGoal({ label, value, max, shown = `${value}/${max}`, color }: GalleryGoalProps) {
  return (
    <View style={styles.goal}>
      <View style={styles.goalTop}>
        <AppText weight="extraBold">{label}</AppText>
        <AppText weight="extraBold" color="muted">
          {shown}
        </AppText>
      </View>
      <ProgressBar value={value} max={max} color={color} accessibilityLabel={`${label}, ${shown}`} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  sectionTitle: { ...typeScale.title },
  goal: { gap: spacing.xs },
  // Like Today's goal rows: at big font sizes the numbers move under the label instead of squashing it.
  goalTop: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: spacing.sm },
});
