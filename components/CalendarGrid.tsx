// =============================================================================
// components/CalendarGrid.tsx: a week or a month of days, for History
// -----------------------------------------------------------------------------
// Stage 9a (FR-29 #63). Each day is a button with its number and a mark for
// each KIND of log it has, each with its own shape. Marks only say "something was logged", never "good" or
// "bad". TalkBack hears the same in words, so nothing depends on colour alone.
// Days still to come are faded and can't be tapped.
// =============================================================================

import { Pressable, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { makeStyles, useTheme } from '@/hooks/useTheme';
import { dayNumber, LOG_KIND_LABEL, LOG_KINDS, spokenDay, type DayMarks, type LogKind } from '@/lib/calendar';
import { edge, radii, screenEdge, spacing, touchTarget, type ColorName } from '@/theme';

/** Each kind's mark: a shape of its own (never colour alone), in its meaning's colour. */
const MARK: Record<LogKind, { color: ColorName; shape: string }> = {
  stool: { color: 'stoolIcon', shape: 'M0 5a5 5 0 1 0 10 0a5 5 0 1 0-10 0z' }, // a dot
  meal: { color: 'goldIcon', shape: 'M.5 .5h9v9h-9z' }, // a square
  reflux: { color: 'heartburnIcon', shape: 'M5 0l5 10H0z' }, // a triangle
  checkin: { color: 'selectedEdge', shape: 'M5 0l5 5-5 5-5-5z' }, // a diamond
  water: { color: 'blueIcon', shape: 'M0 3h10v4H0z' }, // a bar
};
const MARK_SIZE = 7;

function Mark({ kind, testID }: { kind: LogKind; testID?: string }) {
  const { colors } = useTheme();
  const { color, shape } = MARK[kind];
  return (
    <Svg width={MARK_SIZE} height={MARK_SIZE} viewBox="0 0 10 10" testID={testID}>
      <Path d={shape} fill={colors[color]} />
    </Svg>
  );
}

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
  const styles = useStyles();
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
                  color={outside ? 'muted' : 'text'}
                  style={day === today && styles.today}>
                  {dayNumber(day)}
                </AppText>
                <View style={styles.dots}>
                  {LOG_KINDS.filter((k) => kinds?.has(k)).map((k) => (
                    <Mark key={k} kind={k} testID={`dot-${day}-${k}`} />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
      {/* What each mark means. Hidden from TalkBack, which hears the words per day. */}
      <View style={styles.key} aria-hidden>
        {LOG_KINDS.map((k) => (
          <View key={k} style={styles.keyItem}>
            <Mark kind={k} />
            <AppText variant="small" color="muted">
              {LOG_KIND_LABEL[k]}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  grid: { gap: spacing.xs },
  week: { flexDirection: 'row' },
  letter: { flex: 1, textAlign: 'center' },
  day: {
    flex: 1,
    minHeight: touchTarget + spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.chip,
    // Always there but see-through, so nothing moves when a day is chosen.
    borderWidth: edge.selected,
    borderColor: 'transparent',
  },
  daySelected: { backgroundColor: colors.selected },
  dayEdge: { borderColor: colors.selectedEdge },
  today: { textDecorationLine: 'underline' },
  future: { opacity: 0.4 },
  // A fixed height, so days with and without marks keep their numbers in line.
  dots: { flexDirection: 'row', gap: 1, height: MARK_SIZE },
  key: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: spacing.md, marginTop: spacing.xs },
  keyItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
}));
