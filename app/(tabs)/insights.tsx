// =============================================================================
// app/(tabs)/insights.tsx: the Insights tab
// -----------------------------------------------------------------------------
//   Insights
//   (Week | Month)        28 Dec to 3 Jan
//   5 healthy days out of 6 logged
//   the chart             Stage 11, FR-15 #19 (components/StoolChart.tsx)
//   2 days since your last logged poo.
//   Badges                Stage 10, FR-21 #25: earned, or how far you've got
//
// Food and heartburn patterns (FR-16 #20) are their own stage. The chart and the
// badges are read apart, so one can fail and the other still shows.
// =============================================================================
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { BadgeTile } from '@/components/BadgeTile';
import { LoadError } from '@/components/DayLog';
import { SegmentedSwitch } from '@/components/SegmentedSwitch';
import { StoolChart } from '@/components/StoolChart';
import { useBadges } from '@/hooks/useBadges';
import { useInsights, type InsightsChart } from '@/hooks/useInsights';
import { useLanguage } from '@/hooks/useLanguage';
import { useNewDay } from '@/hooks/useNewDay';
import { makeStyles } from '@/hooks/useTheme';
import { monthTitle, periodLabel } from '@/lib/calendar';
import type { T } from '@/lib/i18n/translate';
import { lastPooCopy } from '@/lib/insights/lastPoo';
import { healthyDaysText } from '@/lib/insights/stoolChart';
import { screenEdge, spacing } from '@/theme';

export default function InsightsScreen() {
  const { t } = useLanguage();
  const styles = useStyles();
  const db = useSQLiteContext();
  const { badges, failed: badgesFailed, load: loadBadges } = useBadges(db);
  const { view, setView, chart, failed: chartFailed, load: loadChart } = useInsights(db);

  // Each time the tab opens, so a log made, undone or deleted elsewhere counts.
  useFocusEffect(
    useCallback(() => {
      loadBadges();
    }, [loadBadges]),
  );
  // The same, and after Week/Month.
  useFocusEffect(
    useCallback(() => {
      loadChart();
    }, [loadChart]),
  );
  // Left open past midnight, or opened again the next day.
  useNewDay(loadChart, loadChart);

  const views = [
    { key: 'week', label: t('common.week') },
    { key: 'month', label: t('common.month') },
  ] as const;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.group}>
          <AppText weight="black" variant="screen" accessibilityRole="header">
            {t('tabs.insights')}
          </AppText>
          <View style={styles.period}>
            <SegmentedSwitch options={views} value={view} onChange={setView} />
            {chart ? <AppText color="muted">{periodText(t, chart)}</AppText> : null}
          </View>
          {chart ? <ChartGroup chart={chart} /> : null}
          {chartFailed ? <LoadError text={t('insights.chartFailed')} onRetry={loadChart} /> : null}
        </View>

        <View style={styles.group}>
          <View style={styles.heading}>
            <AppText weight="black" variant="heading" accessibilityRole="header">
              {t('badges.title')}
            </AppText>
            {badges ? (
              <AppText color="muted">
                {t('badges.count', { earned: badges.filter((b) => b.earned).length, total: badges.length })}
              </AppText>
            ) : null}
          </View>
          {badges?.map((badge) => <BadgeTile key={badge.id} badge={badge} />)}
          {badgesFailed ? <LoadError text={t('badges.loadFailed')} onRetry={loadBadges} /> : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/** "28 Dec to 3 Jan", or "January 2027". */
function periodText(t: T, { view, today }: InsightsChart): string {
  const period = periodLabel(t, view, today, today);
  return view === 'week' ? period : t('dates.monthYear', { month: monthTitle(t, today), year: period });
}

/** The sentence, the chart, what it means, and the last poo. */
function ChartGroup({ chart: { view, today, days, daysSincePoo } }: { chart: InsightsChart }) {
  const { t } = useLanguage();
  const styles = useStyles();
  return (
    <View style={styles.group}>
      <AppText weight="black" variant="sentence" accessibilityLiveRegion="polite">
        {healthyDaysText(t, days, view)}
      </AppText>
      <AppText color="muted">{t('insights.band')}</AppText>
      <StoolChart days={days} view={view} today={today} />
      {days.some((d) => d.tried) ? (
        <AppText color="muted">{t('insights.ring')}</AppText>
      ) : null}
      <AppText weight="extraBold">{lastPooCopy(t, daysSincePoo)}</AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.page },
  content: { paddingHorizontal: screenEdge, paddingVertical: spacing.md, gap: spacing.lg },
  group: { gap: spacing.gap },
  // The dates go under the switch at a very large font size.
  period: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: spacing.gap },
}));
