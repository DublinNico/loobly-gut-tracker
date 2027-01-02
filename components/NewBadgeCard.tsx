// =============================================================================
// components/NewBadgeCard.tsx: "New badge: First log", on the Saved screen
// -----------------------------------------------------------------------------
// Stage 10 (FR-21 #25). One line per badge this entry earned. Like the streak and
// the XP, Saved leaves it out beside a GP card: a reward next to a health
// warning would feel wrong. The badge is still earned and shows on Insights.
// =============================================================================
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BadgeIcon } from '@/components/BadgeIcon';
import { PopIn } from '@/components/PopIn';
import { useLanguage } from '@/hooks/useLanguage';
import type { Badge } from '@/lib/badges';
import { spacing } from '@/theme';

export function NewBadgeCard({ badges }: { badges: readonly Badge[] }) {
  const { t } = useLanguage();
  return (
    <PopIn style={styles.box} testID="new-badges">
      {badges.map(({ id, kind }) => (
        <View key={id} style={styles.row}>
          <BadgeIcon kind={kind} earned />
          <AppText weight="black" variant="link" style={styles.words}>
            {t('saved.newBadge', { name: t(`badges.${id}.name`) })}
          </AppText>
        </View>
      ))}
    </PopIn>
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: 'stretch', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  words: { flex: 1 },
});
