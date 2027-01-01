// =============================================================================
// app/(tabs)/insights.tsx: the Insights tab
// -----------------------------------------------------------------------------
// Stage 10 (FR-21 #25): every badge, earned or greyed out with how far you've
// got. The charts and patterns are their own stage and will go above the badges.
// =============================================================================
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { BadgeTile } from '@/components/BadgeTile';
import { Card } from '@/components/Card';
import { LoadError } from '@/components/DayLog';
import { useBadges } from '@/hooks/useBadges';
import { useTabBar } from '@/hooks/useTabBar';
import { makeStyles } from '@/hooks/useTheme';
import { screenEdge, spacing } from '@/theme';

export default function InsightsScreen() {
  const styles = useStyles();
  const { space } = useTabBar(); // the room the floating tab bar takes up
  const { badges, failed, load } = useBadges(useSQLiteContext());

  // Each time the tab opens, so a log made, undone or deleted elsewhere counts.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: space + spacing.md }]}>
        <View style={styles.group}>
          <AppText weight="black" variant="screen" accessibilityRole="header">
            Insights
          </AppText>
          <Card>
            <AppText color="muted">Charts and patterns from your own logs will appear here.</AppText>
          </Card>
        </View>

        <View style={styles.group}>
          <View style={styles.heading}>
            <AppText weight="black" variant="heading" accessibilityRole="header">
              Badges
            </AppText>
            {badges ? (
              <AppText color="muted">
                {badges.filter((b) => b.earned).length} of {badges.length} earned
              </AppText>
            ) : null}
          </View>
          {badges?.map((badge) => <BadgeTile key={badge.id} badge={badge} />)}
          {failed ? <LoadError text="Couldn't load your badges." onRetry={load} /> : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.page },
  content: { paddingHorizontal: screenEdge, paddingTop: spacing.md, gap: spacing.lg },
  group: { gap: spacing.gap },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: spacing.gap },
}));
