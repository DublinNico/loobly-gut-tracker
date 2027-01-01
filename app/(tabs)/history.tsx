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
import { useNewDay } from '@/hooks/useNewDay';
import { makeStyles } from '@/hooks/useTheme';
import { dayLabel, monthTitle, periodLabel } from '@/lib/calendar';
import { wordStep } from '@/lib/layout';
import { formatGlasses } from '@/lib/water';
import { radii, rowHeight, screenEdge, spacing, touchTarget } from '@/theme';

const VIEWS = [
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
] as const;

export default function HistoryScreen() {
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

  const isToday = selected === today;
  // Not "nothing" when there was water, or when water couldn't be read.
  const emptyText = waterMl !== 0 ? null : isToday ? 'Nothing logged yet today.' : 'Nothing was logged on this day.';

  // The month's name never breaks in the middle. Sized for the longest one, so it
  // stays the same size from month to month.
  const { width, fontScale } = useWindowDimensions();
  const titleSize = wordStep('screen', 'September', width - 2 * screenEdge - 2 * touchTarget, fontScale);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Group 1: which days. */}
        <View style={styles.days}>
          <View>
            <View style={styles.row}>
              <AppText weight="black" variant={titleSize} accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.fill}>
                {monthTitle(selected)}
              </AppText>
              <RoundButton icon="back" look="none" label={`Previous ${view}`} onPress={() => history.move(-1)} />
              <RoundButton
                icon="forward"
                look="none"
                label={`Next ${view}`}
                onPress={() => history.move(1)}
                disabled={!history.canGoNext}
              />
            </View>
            <AppText color="muted" accessibilityLiveRegion="polite">
              {periodLabel(view, selected, today)}
            </AppText>
          </View>
          <View style={[styles.row, styles.wrap]}>
            <SegmentedSwitch options={VIEWS} value={view} onChange={history.setView} />
            {isToday ? null : <TextLink label="Back to today" size="sm" onPress={() => history.select(today)} />}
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
          {history.calendarFailed ? <LoadError text="Couldn't load the calendar's colours." onRetry={load} /> : null}
        </View>

        {/* Group 2: the chosen day, on a soft green panel down to the menu. */}
        <View style={styles.panel} testID="day-panel">
          <AppText weight="black" variant="question" accessibilityRole="header">
            {dayLabel(selected, today)}
          </AppText>
          <View>
            {/* A new key per day: an open dialog or an error never carries over. */}
            <DayLog key={selected} list={history.list} whose="this day's" emptyText={emptyText} reload={history.reload} />
            {waterMl ? (
              <View style={styles.water} accessible accessibilityLabel={`Water, ${formatGlasses(waterMl)}`}>
                <View style={styles.waterPicture}>
                  <LogIcon icon="water" size={26} />
                </View>
                <AppText weight="extraBold">{formatGlasses(waterMl)} of water</AppText>
              </View>
            ) : null}
            {history.waterFailed ? <LoadError text="Couldn't load this day's water." onRetry={load} /> : null}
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
