// =============================================================================
// components/NewBadgeCard.tsx: "New badge: First log", on the Saved screen
// -----------------------------------------------------------------------------
// Stage 10 (FR-21 #25). One line per badge this entry earned. Like the streak and
// XP cards, Saved leaves it out beside a GP card: a reward next to a health
// warning would feel wrong. The badge is still earned and shows on Insights.
// =============================================================================
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BadgeIcon } from '@/components/BadgeIcon';
import { Card } from '@/components/Card';
import { PopIn } from '@/components/PopIn';
import type { Badge } from '@/lib/badges';
import { spacing } from '@/theme';

export function NewBadgeCard({ badges }: { badges: readonly Badge[] }) {
  return (
    <PopIn style={styles.box} testID="new-badges">
      <Card shape="row">
        {badges.map(({ id, kind, name }) => (
          <View key={id} style={styles.row}>
            <BadgeIcon kind={kind} earned />
            <AppText weight="black" variant="button" style={styles.words}>
              New badge: {name}
            </AppText>
          </View>
        ))}
      </Card>
    </PopIn>
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  words: { flex: 1 },
});
