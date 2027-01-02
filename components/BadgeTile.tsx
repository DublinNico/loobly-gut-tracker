// =============================================================================
// components/BadgeTile.tsx: one badge on Insights (Stage 10, FR-21 #25)
// -----------------------------------------------------------------------------
//   (medal)  7-day streak
//            Log 7 days in a row
//            Best: 3 of 7 days        or "Earned"
// A plain row, no box round it. A locked one is greyed out: grey medal, padlock and grey words, which still
// pass the 4.5:1 contrast rule. It isn't a button, so the whole tile is one
// TalkBack stop that says everything.
// =============================================================================
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BadgeIcon } from '@/components/BadgeIcon';
import { useLanguage } from '@/hooks/useLanguage';
import { badgeSpoken, badgeStatus, type BadgeState } from '@/lib/badges';
import { spacing } from '@/theme';

export function BadgeTile({ badge }: { badge: BadgeState }) {
  const { t } = useLanguage();
  const { id, kind, earned } = badge;
  return (
    <View style={styles.row} accessible accessibilityLabel={badgeSpoken(t, badge)}>
      <BadgeIcon kind={kind} earned={earned} size={52} />
      <View style={styles.words}>
        <AppText weight="black" variant="link" color={earned ? 'text' : 'muted'}>
          {t(`badges.${id}.name`)}
        </AppText>
        <AppText variant="small" color="muted">
          {t(`badges.${id}.how`)}
        </AppText>
        <AppText variant="small" weight="extraBold" color={earned ? 'text' : 'muted'}>
          {badgeStatus(t, badge)}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
  words: { flex: 1 },
});
