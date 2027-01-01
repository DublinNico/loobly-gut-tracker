// =============================================================================
// components/BadgeTile.tsx: one badge on Insights (Stage 10, FR-21 #25)
// -----------------------------------------------------------------------------
//   (medal)  7-day streak
//            Log 7 days in a row
//            Best: 3 of 7 days        or "Earned"
// A locked one is greyed out: grey medal, padlock and grey words, which still
// pass the 4.5:1 contrast rule. It isn't a button, so the whole tile is one
// TalkBack stop that says everything.
// =============================================================================
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BadgeIcon } from '@/components/BadgeIcon';
import { Card } from '@/components/Card';
import { badgeSpoken, badgeStatus, type BadgeState } from '@/lib/badges';
import { spacing } from '@/theme';

export function BadgeTile({ badge }: { badge: BadgeState }) {
  const { kind, earned, name, how } = badge;
  return (
    <View accessible accessibilityLabel={badgeSpoken(badge)}>
      <Card shape="row" style={styles.row}>
        <BadgeIcon kind={kind} earned={earned} />
        <View style={styles.words}>
          <AppText weight="black" variant="button" color={earned ? 'text' : 'muted'}>
            {name}
          </AppText>
          <AppText variant="small" color="muted">
            {how}
          </AppText>
          <AppText variant="small" weight="extraBold" color={earned ? 'text' : 'muted'}>
            {badgeStatus(badge)}
          </AppText>
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  words: { flex: 1 },
});
