// =============================================================================
// components/RewardTiles.tsx: the streak and the XP earned, on the Saved screen
// -----------------------------------------------------------------------------
// Stage 8 (FR-13 #17, FR-14 #18). Two cards with a big number. They pop in 300ms
// after they appear (docs/animations.md 5); nothing waits for them. Reduce
// Motion: no animation. The Saved screen leaves them out beside a GP card.
// =============================================================================

import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { PopIn } from '@/components/PopIn';
import { streakLabel } from '@/lib/streak';
import { spacing } from '@/theme';

type RewardTilesProps = {
  /** Days in a row; null = couldn't be read, shown as "–". */
  streak: number | null;
  /** XP this one log earned. */
  xpEarned: number;
};

export function RewardTiles({ streak, xpEarned }: RewardTilesProps) {
  return (
    <PopIn style={styles.row} testID="reward-tiles">
      {/* Each card is one TalkBack stop: "Streak, 6 days". */}
      <Reward value={streak === null ? '–' : String(streak)} unit="day streak" spoken={`Streak, ${streak === null ? 'not loaded' : streakLabel(streak)}`} />
      <Reward value={`+${xpEarned}`} unit="XP earned" spoken={`XP earned, ${xpEarned}`} />
    </PopIn>
  );
}

function Reward({ value, unit, spoken }: { value: string; unit: string; spoken: string }) {
  return (
    <View style={styles.share} accessible accessibilityLabel={spoken}>
      <Card style={styles.card}>
        <AppText weight="black" variant="headline">
          {value}
        </AppText>
        <AppText style={styles.center}>{unit}</AppText>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignSelf: 'stretch', gap: spacing.gap },
  share: { flex: 1 },
  card: { flexGrow: 1, alignItems: 'center', gap: 0 }, // equal heights, even if one wraps
  center: { textAlign: 'center' },
});
