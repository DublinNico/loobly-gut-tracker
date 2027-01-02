// =============================================================================
// app/(tabs)/history.tsx: the History tab: look back at any day
// -----------------------------------------------------------------------------
// Stage 9a (FR-29 #63). Today stays about today; every other day lives here,
// one day at a time, so months of logs never pile up on one screen:
//   December                          <  >
//   (Week | Month)           Back to today
//   M  T  W  T  F  S  S        a circle per day, coloured by its stools
//   Yesterday                  soft green panel: the chosen day's entries, then
//   [ Add to this day ]        its water total, and the main button
//
// "Add to this day" logs something forgotten (components/AddToDay.tsx, 9b).
// Water shows as one total, not glass by glass. State and reading: hooks/useHistory.ts.
// =============================================================================

import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AddToDay } from '@/components/AddToDay';
import { AppText } from '@/components/AppText';
import { CalendarGrid } from '@/components/CalendarGrid';
import { DayLog, LoadError } from '@/components/DayLog';
import { LogIcon } from '@/components/LogIcon';
import { RoundButton } from '@/components/RoundButton';
import { SegmentedSwitch } from '@/components/SegmentedSwitch';
import { TextLink } from '@/components/TextLink';
import { PICTURE } from '@/components/TimelineItem';
import { useHistory } from '@/hooks/useHistory';
import { useLanguage } from '@/hooks/useLanguage';
import { useNewDay } from '@/hooks/useNewDay';
import { makeStyles } from '@/hooks/useTheme';
import { allMonths, dayLabel, monthTitle, periodLabel } from '@/lib/calendar';
import { wordStep } from '@/lib/layout';
import { formatGlasses, glassCount } from '@/lib/water';
import { radii, rowHeight, screenEdge, spacing } from '@/theme';

export default function HistoryScreen() {
  const { t } = useLanguage();
  const styles = useStyles();
  const db = useSQLiteContext();
  const history = useHistory(db);
  const { load, refreshToday, today, selected, view, waterMl } = history;

  // On opening, after an edit, and each time another day or view is chosen.
  useFocusEffect(
    useCallback(() => {
      refreshToday();
      load();
    }, [load, refreshToday]),
  );
  // Back from the background: focus doesn't fire then.
  const onActive = useCallback(() => {
    refreshToday();
    load();
  }, [load, refreshToday]);
  useNewDay(refreshToday, onActive);

  const views = [
    { key: 'week', label: t('common.week') },
    { key: 'month', label: t('common.month') },
  ] as const;
  const isToday = selected === today;
  // Not "nothing" when there was water, or when water couldn't be read.
  const emptyText = waterMl !== 0 ? null : t(isToday ? 'history.emptyToday' : 'history.emptyDay');

  // The month's name stays on one line (with very large text a long one may wrap).
  // Sized for the longest one, so nothing moves from month to month.
  const { width, fontScale } = useWindowDimensions();
  const titleSize = wordStep('screen', allMonths(t), width - 2 * screenEdge, fontScale);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Group 1: which days. */}
        <View style={styles.days}>
          <View>
            <AppText weight="black" variant={titleSize} accessibilityRole="header" accessibilityLiveRegion="polite">
              {monthTitle(t, selected)}
            </AppText>
            {/* The arrows sit beside the dates they change, so the month has the full width. */}
            <View style={styles.row}>
              <AppText color="muted" accessibilityLiveRegion="polite" style={styles.fill}>
                {periodLabel(t, view, selected, today)}
              </AppText>
              <RoundButton icon="back" look="none" label={t(view === 'week' ? 'history.previousWeek' : 'history.previousMonth')} onPress={() => history.move(-1)} />
              <RoundButton
                icon="forward"
                look="none"
                label={t(view === 'week' ? 'history.nextWeek' : 'history.nextMonth')}
                onPress={() => history.move(1)}
                disabled={!history.canGoNext}
              />
            </View>
          </View>
          <View style={[styles.row, styles.wrap]}>
            <SegmentedSwitch options={views} value={view} onChange={history.setView} />
            {isToday ? null : <TextLink label={t('history.backToToday')} size="sm" onPress={() => history.select(today)} />}
          </View>
          <CalendarGrid
            days={history.days}
            marks={history.marks}
            stools={history.stools}
            selected={selected}
            today={today}
            month={view === 'month' ? selected.slice(0, 7) : undefined}
            onSelect={history.select}
          />
          {history.calendarFailed ? <LoadError text={t('history.coloursFailed')} onRetry={load} /> : null}
        </View>

        {/* Group 2: the chosen day, on a soft green panel down to the menu. */}
        <View style={styles.panel} testID="day-panel">
          <AppText weight="black" variant="question" accessibilityRole="header">
            {dayLabel(t, selected, today)}
          </AppText>
          <View>
            {/* A new key per day: an open dialog or an error never carries over. */}
            <DayLog key={selected} list={history.list} whose="day" emptyText={emptyText} reload={history.reload} />
            {waterMl ? (
              <View style={styles.water} accessible accessibilityLabel={t('water.spoken', { glasses: formatGlasses(t, waterMl) })}>
                <View style={styles.waterPicture}>
                  <LogIcon icon="water" size={26} />
                </View>
                <AppText weight="extraBold">{t('water.ofWater', { count: glassCount(waterMl) })}</AppText>
              </View>
            ) : null}
            {history.waterFailed ? <LoadError text={t('water.dayLoadFailed')} onRetry={load} /> : null}
          </View>
          <AddToDay day={selected} today={today} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.page },
  scroll: { flexGrow: 1, gap: spacing.lg },
  days: { paddingHorizontal: screenEdge, paddingTop: spacing.md, gap: spacing.gap },
  row: { flexDirection: 'row', alignItems: 'center' },
  // The link goes under the switch at a very large font size.
  wrap: { flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.sm },
  fill: { flex: 1 },
  panel: {
    flexGrow: 1,
    paddingHorizontal: screenEdge,
    paddingVertical: spacing.lg + spacing.xs,
    gap: spacing.lg,
    borderTopLeftRadius: radii.top,
    borderTopRightRadius: radii.top,
    backgroundColor: colors.soft,
  },
  // Lined up with the entries above it (components/TimelineItem.tsx).
  water: { flexDirection: 'row', alignItems: 'center', gap: spacing.gap, minHeight: rowHeight - spacing.sm },
  waterPicture: { width: PICTURE, alignItems: 'center' },
}));
