// =============================================================================
// components/CalendarGrid.tsx: a week or a month of days, for History
// -----------------------------------------------------------------------------
// Stage 9a (FR-29 #63). Each day is a button with its number and a dot for each
// KIND of log it has. Dots only say "something was logged", never "good" or
// "bad". TalkBack hears the same in words, so nothing depends on colour alone.
// Days still to come are faded and can't be tapped.
// =============================================================================

import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { dayNumber, LOG_KIND_LABEL, LOG_KINDS, spokenDay, type DayMarks, type LogKind } from '@/lib/calendar';
import { colors, radii, screenEdge, spacing, touchTarget, type ColorName } from '@/theme';

/** Each kind's dot: the same colour as its tile on Today. */
const DOT: Record<LogKind, ColorName> = {
  stool: 'oliveLight',
  meal: 'terracotta',
  reflux: 'mustard',
  checkin: 'berry',
  water: 'teal',
};
const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

type CalendarGridProps = {
  /** Whole weeks, Monday first. */
  days: readonly string[];
  marks: DayMarks;
  selected: string;
  today: string;
  /** In Month view, 'YYYY-MM': days of the months either side are paler. */
  month?: string;
  onSelect: (day: string) => void;
};

export function CalendarGrid({ days, marks, selected, today, month, onSelect }: CalendarGridProps) {
  const weeks = Array.from({ length: days.length / 7 }, (_, i) => days.slice(i * 7, i * 7 + 7));
  // Seven full-size buttons need 308dp. On a very narrow phone (under 348dp) the
  // calendar borrows the missing room from the screen's side edges.
  const room = useWindowDimensions().width - 2 * screenEdge;
  const borrowed = Math.max(0, (7 * touchTarget - room) / 2);
  return (
    <View testID="calendar-grid" style={[styles.grid, { marginHorizontal: -borrowed }]}>
      {/* The letters help the eye; TalkBack hears the weekday with each day. */}
      <View style={styles.week} aria-hidden>
        {LETTERS.map((letter, i) => (
          <AppText key={i} variant="small" color="muted" style={styles.letter}>
            {letter}
          </AppText>
        ))}
      </View>
      {weeks.map((week) => (
        <View key={week[0]} style={styles.week}>
          {week.map((day) => {
            const kinds = marks.get(day);
            const future = day > today;
            const isSelected = day === selected;
            const outside = month !== undefined && !day.startsWith(month);
            return (
              <Pressable
                key={day}
                onPress={() => onSelect(day)}
                disabled={future}
                accessibilityRole="button"
                accessibilityLabel={spokenDay(day, today, kinds)}
                accessibilityState={{ selected: isSelected, disabled: future }}
                style={({ pressed }) => [
                  styles.day,
                  (isSelected || pressed) && styles.daySelected,
                  isSelected && styles.dayEdge,
                  future && styles.future,
                ]}>
                <AppText
                  weight={day === today || isSelected ? 'black' : 'bold'}
                  color={day === today ? 'olive' : outside ? 'muted' : 'ink'}>
                  {dayNumber(day)}
                </AppText>
                <View style={styles.dots}>
                  {LOG_KINDS.filter((k) => kinds?.has(k)).map((k) => (
                    <View key={k} testID={`dot-${day}-${k}`} style={[styles.dot, { backgroundColor: colors[DOT[k]] }]} />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
      {/* What each colour means. Hidden from TalkBack, which hears the words per day. */}
      <View style={styles.key} aria-hidden>
        {LOG_KINDS.map((k) => (
          <View key={k} style={styles.keyItem}>
            <View style={[styles.dot, { backgroundColor: colors[DOT[k]] }]} />
            <AppText variant="small" color="muted">
              {LOG_KIND_LABEL[k]}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

const DOT_SIZE = radii.calendarDot * 2;

const styles = StyleSheet.create({
  grid: { gap: spacing.xs },
  week: { flexDirection: 'row' },
  letter: { flex: 1, textAlign: 'center' },
  day: {
    flex: 1,
    minHeight: touchTarget + spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    // Always there but see-through, so nothing moves when a day is chosen.
    borderWidth: 2,
    borderColor: 'transparent',
  },
  daySelected: { backgroundColor: colors.oliveTint },
  dayEdge: { borderColor: colors.oliveLight },
  future: { opacity: 0.4 },
  // A fixed height, so days with and without dots keep their numbers in line.
  dots: { flexDirection: 'row', gap: spacing.xxs, height: DOT_SIZE },
  dot: { width: DOT_SIZE, height: DOT_SIZE, borderRadius: radii.calendarDot },
  key: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: spacing.md, marginTop: spacing.xs },
  keyItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
