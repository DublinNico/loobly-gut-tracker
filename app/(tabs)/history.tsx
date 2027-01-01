// =============================================================================
// app/(tabs)/history.tsx: the History tab: look back at any day
// -----------------------------------------------------------------------------
// Stage 9a (FR-29 #63). Today stays about today; every other day lives here,
// one day at a time, so months of logs never pile up on one screen:
//   History                    [Week] [Month]
//   <   28 Dec to 3 Jan   >
//   M  T  W  T  F  S  S        dots = kinds of log on that day
//   Yesterday                  the chosen day: water total, then its entries
//
// "+ Add to this day" logs something forgotten (components/AddToDay.tsx, 9b).
// Water shows as one total, not glass by glass. State and reading: hooks/useHistory.ts.
// =============================================================================

import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect } from 'react';
import { AppState, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { AddToDay } from '@/components/AddToDay';
import { AppText } from '@/components/AppText';
import { CalendarArrow } from '@/components/CalendarArrow';
import { CalendarGrid } from '@/components/CalendarGrid';
import { Chip } from '@/components/Chip';
import { ChunkyButton } from '@/components/ChunkyButton';
import { DayLog, LoadError } from '@/components/DayLog';
import { useHistory } from '@/hooks/useHistory';
import { dayLabel, periodLabel } from '@/lib/calendar';
import { formatWater } from '@/lib/water';
import { colors, screenEdge, spacing, typeScale } from '@/theme';

export default function HistoryScreen() {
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
  // Left open past midnight, or back from the background: move on to the new day.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const waitForMidnight = () => {
      clearTimeout(timer);
      const now = new Date();
      // Day + 1 at 00:00 local time, so a 23- or 25-hour day is right too.
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = setTimeout(() => {
        refreshToday();
        waitForMidnight();
      }, midnight.getTime() - now.getTime());
    };
    waitForMidnight();
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      refreshToday();
      load(); // focus doesn't fire when the app comes back
      waitForMidnight(); // timers can stand still while the phone sleeps: count again
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [load, refreshToday]);

  const isToday = selected === today;
  // Not "nothing" when there was water, or when water couldn't be read.
  const emptyText = waterMl !== 0 ? null : isToday ? 'Nothing logged yet today.' : 'Nothing was logged on this day.';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Group 1: which days. */}
        <View style={styles.group}>
          <View style={styles.header}>
            <AppText weight="black" variant="title" accessibilityRole="header">
              History
            </AppText>
            <View style={styles.views} accessibilityRole="radiogroup">
              <Chip label="Week" role="radio" selected={view === 'week'} onToggle={() => history.setView('week')} />
              <Chip label="Month" role="radio" selected={view === 'month'} onToggle={() => history.setView('month')} />
            </View>
          </View>
          <View style={styles.period}>
            <CalendarArrow direction="back" label={`Previous ${view}`} onPress={() => history.move(-1)} />
            <AppText weight="extraBold" style={styles.periodText} accessibilityLiveRegion="polite">
              {periodLabel(view, selected)}
            </AppText>
            <CalendarArrow
              direction="forward"
              label={`Next ${view}`}
              onPress={() => history.move(1)}
              disabled={!history.canGoNext}
            />
          </View>
          <CalendarGrid
            days={history.days}
            marks={history.marks}
            selected={selected}
            today={today}
            month={view === 'month' ? selected.slice(0, 7) : undefined}
            onSelect={history.select}
          />
          {history.marksFailed ? <LoadError text="Couldn't load the dots." onRetry={load} /> : null}
          {isToday ? null : (
            <ChunkyButton label="Back to today" variant="outline" onPress={() => history.select(today)} />
          )}
        </View>

        {/* Group 2: the chosen day. */}
        <View style={styles.group}>
          <AppText weight="black" accessibilityRole="header">
            {dayLabel(selected, today)}
          </AppText>
          {waterMl ? (
            <View style={styles.water} accessible accessibilityLabel={`Water, ${formatWater(waterMl)}`}>
              <Svg width={20} height={20} viewBox="0 0 24 24" aria-hidden>
                <Path d="M12 2s7 8 7 13a7 7 0 0 1-14 0c0-5 7-13 7-13z" fill={colors.tealLight} />
              </Svg>
              <AppText weight="extraBold" color="tealShadow">
                {formatWater(waterMl)} of water
              </AppText>
            </View>
          ) : null}
          {history.waterFailed ? <LoadError text="Couldn't load this day's water." onRetry={load} /> : null}
          <AddToDay day={selected} today={today} />
          {/* A new key per day: an open dialog or an error never carries over. */}
          <DayLog key={selected} list={history.list} whose="this day's" emptyText={emptyText} reload={history.reload} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: screenEdge, paddingTop: spacing.md, paddingBottom: spacing.xl, gap: spacing.lg },
  group: { gap: spacing.sm + spacing.xs },
  // Wraps, so the chips go under the title at a very large font size.
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  views: { flexDirection: 'row', gap: spacing.sm },
  period: { flexDirection: 'row', alignItems: 'center' },
  periodText: { ...typeScale.body, flex: 1, textAlign: 'center' },
  water: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
