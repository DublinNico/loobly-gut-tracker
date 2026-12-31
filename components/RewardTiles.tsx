// =============================================================================
// components/RewardTiles.tsx: STREAK and XP EARNED on the Saved screen
// -----------------------------------------------------------------------------
// Wireframe Saved.png; Stage 8 (FR-13 #17, FR-14 #18). Two tiles with a coloured
// header and a big number. They pop in 300ms after they appear
// (docs/animations.md 5); nothing waits for them. Reduce Motion: no animation.
// The Saved screen leaves them out beside a GP card.
//
// Each tile is ONE solid colour with a white panel set into it. A coloured
// border round a white card looked the same, but white showed through at the
// corners, where the border and the header didn't quite meet.
// =============================================================================

import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { streakLabel } from '@/lib/streak';
import { colors, radii, spacing } from '@/theme';

const POP_DELAY_MS = 300;
const POP_MS = 250;
/** How thick the coloured edge round the white panel is. */
const EDGE = 2;

type RewardTilesProps = {
  /** Days in a row; null = couldn't be read, shown as "–". */
  streak: number | null;
  /** XP this one log earned. */
  xpEarned: number;
};

export function RewardTiles({ streak, xpEarned }: RewardTilesProps) {
  const reduceMotion = useReduceMotion();
  // 0 = hidden and slightly small, 1 = in place.
  const shown = useSharedValue(0);
  useEffect(() => {
    shown.value = reduceMotion
      ? 1
      : withDelay(POP_DELAY_MS, withTiming(1, { duration: POP_MS, easing: Easing.out(Easing.back(1.7)) }));
  }, [reduceMotion, shown]);
  const pop = useAnimatedStyle(() => ({
    opacity: Math.min(1, shown.value), // the pop goes a little past 1
    transform: [{ scale: 0.9 + 0.1 * shown.value }],
  }));

  return (
    <Animated.View style={[styles.row, pop]} testID="reward-tiles">
      {/* Each tile is one TalkBack stop: "Streak, 6 days". */}
      <View
        testID="streak-tile"
        style={[styles.tile, { backgroundColor: colors.terracotta }]}
        accessible
        accessibilityLabel={`Streak, ${streak === null ? 'not loaded' : streakLabel(streak)}`}>
        <View style={styles.header}>
          <AppText weight="black" variant="small" style={styles.center}>
            STREAK
          </AppText>
        </View>
        <View style={styles.panel}>
          <AppText weight="black" variant="title" color="terracottaText" style={styles.center}>
            {streak === null ? '–' : streakLabel(streak)}
          </AppText>
        </View>
      </View>
      <View
        testID="xp-tile"
        style={[styles.tile, { backgroundColor: colors.berry }]}
        accessible
        accessibilityLabel={`XP earned, ${xpEarned}`}>
        <View style={styles.header}>
          <AppText weight="black" variant="small" color="white" style={styles.center}>
            XP EARNED
          </AppText>
        </View>
        <View style={styles.panel}>
          <AppText weight="black" variant="title" color="berryText" style={styles.center}>
            +{xpEarned}
          </AppText>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignSelf: 'stretch', gap: spacing.sm + spacing.xs },
  // The padding is the coloured edge you see round the white panel.
  tile: { flex: 1, borderRadius: radii.lg, padding: EDGE },
  header: { paddingVertical: spacing.xs, paddingHorizontal: spacing.sm },
  panel: {
    flexGrow: 1, // equal heights, even if one number wraps
    justifyContent: 'center',
    backgroundColor: colors.card,
    // Follows the tile's own curve, so the edge is even at the corners.
    borderBottomLeftRadius: radii.lg - EDGE,
    borderBottomRightRadius: radii.lg - EDGE,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  center: { textAlign: 'center' },
});
