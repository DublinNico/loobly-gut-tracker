// =============================================================================
// app/(tabs)/insights.tsx: the Insights tab
// -----------------------------------------------------------------------------
//   Insights
//   (    Week    |    Month    )
//   28 Dec to 3 Jan
//   5 healthy days out of 6
//   the bars              components/BarChart.tsx
//   Heartburn 2 days      Average sleep 7.2 hours
//   Gus spotted a pattern components/PatternCard.tsx
//   Badges                Stage 10, FR-21 #25: earned, or how far you've got
//
// Stages 11 and 11b (FR-15 #19, part of FR-16 #20). The badges are read apart
// from the rest, so one can fail and the other still shows.
// =============================================================================
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { BadgeTile } from '@/components/BadgeTile';
import { BarChart } from '@/components/BarChart';
import { LoadError } from '@/components/DayLog';
import { InsightNumbers } from '@/components/InsightNumbers';
import { PatternCard } from '@/components/PatternCard';
import { SegmentedSwitch } from '@/components/SegmentedSwitch';
import { useBadges } from '@/hooks/useBadges';
import { useInsights } from '@/hooks/useInsights';
import { useLanguage } from '@/hooks/useLanguage';
import { useNewDay } from '@/hooks/useNewDay';
import { makeStyles } from '@/hooks/useTheme';
import { monthTitle, periodLabel, type CalendarView } from '@/lib/calendar';
import type { T } from '@/lib/i18n/translate';
import { healthyDaysText } from '@/lib/insights/stoolChart';
import { screenEdge, spacing } from '@/theme';

export default function InsightsScreen() {
  const { t } = useLanguage();
  const styles = useStyles();
  const db = useSQLiteContext();
  const { badges, failed: badgesFailed, load: loadBadges } = useBadges(db);
  const { view, setView, period, pattern, failed: insightsFailed, load: loadInsights } = useInsights(db);

  // Each time the tab opens, so a log made, undone or deleted elsewhere counts.
  useFocusEffect(
    useCallback(() => {
      loadBadges();
      loadInsights();
    }, [loadBadges, loadInsights]),
  );
  // Left open past midnight, or opened again the next day.
  useNewDay(loadInsights, loadInsights);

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
          <SegmentedSwitch options={views} value={view} onChange={setView} wide />
          {period ? (
            <>
              <View>
                <AppText color="muted">{periodText(t, period.view, period.today)}</AppText>
                <AppText weight="black" variant="sentence" accessibilityLiveRegion="polite">
                  {healthyDaysText(t, period.days, period.view)}
                </AppText>
              </View>
              <BarChart days={period.days} view={period.view} today={period.today} />
            </>
          ) : null}
          {insightsFailed ? <LoadError text={t('insights.loadFailed')} onRetry={loadInsights} /> : null}
        </View>

        {period ? <InsightNumbers heartburn={period.heartburn} sleep={period.sleep} /> : null}
        {pattern ? <PatternCard result={pattern} /> : null}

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
function periodText(t: T, view: CalendarView, today: string): string {
  const period = periodLabel(t, view, today, today);
  return view === 'week' ? period : t('dates.monthYear', { month: monthTitle(t, today), year: period });
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.page },
  content: { paddingHorizontal: screenEdge, paddingVertical: spacing.md, gap: spacing.lg },
  group: { gap: spacing.gap },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: spacing.gap },
}));
