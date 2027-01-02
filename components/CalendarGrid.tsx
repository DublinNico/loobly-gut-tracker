// =============================================================================
// components/CalendarGrid.tsx: a week or a month of days, for History
// -----------------------------------------------------------------------------
// Stage 9a (FR-29 #63). Each day is a round button, coloured by what that day's
// stools were like: hard, healthy or loose, or quiet if there were none. A day
// with more than one kind gets one upright stripe for each (lib/stoolDays.ts).
// Colour is never the only sign: hard has a short line under the number, loose a
// small wave, and a day with only other logs a dot. TalkBack hears it all in
// words. Days still to come are faded and can't be tapped.
// =============================================================================

import { Pressable, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { useLanguage } from '@/hooks/useLanguage';
import { makeStyles, useTheme } from '@/hooks/useTheme';
import type { TextKey } from '@/lib/i18n/translate';
import { DAY_RING_GAP, dayCircle, dayNumberStep, KEY_DOT, keyFit } from '@/lib/layout';
import { dayNumber, spokenDay, WEEKDAYS, type DayMarks } from '@/lib/calendar';
import { resultsInOrder, type StoolDays, type StoolResult } from '@/lib/stoolDays';
import { edge, radii, screenEdge, spacing, touchTarget, type ColorName } from '@/theme';

const RESULT_COLOR: Record<StoolResult, ColorName> = { hard: 'dayHard', healthy: 'dayHealthy', loose: 'dayLoose' };

/** The small sign under a day's number. Healthy days need none. */
type Sign = 'hard' | 'loose' | 'other';
function SignMark({ sign, color, testID }: { sign: Sign; color: ColorName; testID?: string }) {
  const { colors } = useTheme();
  const line = { stroke: colors[color], strokeWidth: 2, strokeLinecap: 'round', fill: 'none' } as const;
  return (
    <Svg width={SIGN * 2} height={SIGN} viewBox="0 0 12 6" testID={testID}>
      {sign === 'other' ? <Circle cx={6} cy={3} r={2.4} fill={colors[color]} /> : null}
      {sign === 'hard' ? <Path d="M2 3h8" {...line} /> : null}
      {sign === 'loose' ? <Path d="M1.2 3.8c1.6-3 3.200-3 4.800-.8s3.200 2.200 4.800-.8" {...line} /> : null}
    </Svg>
  );
}
const SIGN = 6;

const KEY: readonly { text: TextKey; color: ColorName; sign?: Sign }[] = [
  { text: 'results.healthy', color: 'dayHealthy' },
  { text: 'results.hard', color: 'dayHard', sign: 'hard' },
  { text: 'results.loose', color: 'dayLoose', sign: 'loose' },
];
const OTHER_KEY: typeof KEY = [
  { text: 'history.keyNoStool', color: 'quiet' },
  { text: 'history.keyOther', color: 'quiet', sign: 'other' },
];

type CalendarGridProps = {
  /** Whole weeks, Monday first. */
  days: readonly string[];
  /** Which kinds of log each day has. */
  marks: DayMarks;
  /** What each day's stools were like. */
  stools: StoolDays;
  selected: string;
  today: string;
  /** In Month view, 'YYYY-MM': days of the months either side are paler. */
  month?: string;
  onSelect: (day: string) => void;
};

export function CalendarGrid({ days, marks, stools, selected, today, month, onSelect }: CalendarGridProps) {
  const { t } = useLanguage();
  const styles = useStyles();
  const weeks = Array.from({ length: days.length / 7 }, (_, i) => days.slice(i * 7, i * 7 + 7));
  // Seven full-size buttons need 308dp. On a very narrow phone (under 356dp) the
  // calendar borrows the missing room from the screen's side edges.
  const { width, fontScale } = useWindowDimensions();
  const room = width - 2 * screenEdge;
  const borrowed = Math.max(0, (7 * touchTarget - room) / 2);
  // The circles are a little smaller than that, so two never touch (lib/layout.ts).
  const size = dayCircle((room + 2 * borrowed) / 7);
  const numberSize = dayNumberStep(size, fontScale);
  const fit = keyFit(KEY.map(({ text }) => t(text)), room, fontScale);
  const ringSize = size + 2 * (DAY_RING_GAP + edge.picked);
  return (
    <View testID="calendar-grid" style={[styles.grid, { marginHorizontal: -borrowed }]}>
      {/* The letters help the eye; TalkBack hears the weekday with each day. */}
      <View style={styles.week} aria-hidden>
        {WEEKDAYS.map((weekday) => (
          <AppText key={weekday} weight="extraBold" variant="small" color="muted" style={styles.letter}>
            {t(`weekdayLetters.${weekday}`)}
          </AppText>
        ))}
      </View>
      {weeks.map((week) => (
        <View key={week[0]} style={styles.week}>
          {week.map((day) => {
            const kinds = marks.get(day);
            const results = resultsInOrder(stools.get(day));
            const future = day > today;
            const isSelected = day === selected;
            const outside = month !== undefined && !day.startsWith(month);
            // On a colour the number is always dark; on a quiet day it's the text colour.
            const ink = results.length > 0 ? 'onColour' : 'text';
            const signs: Sign[] = results.length > 0 ? results.filter((r) => r !== 'healthy') : kinds?.size ? ['other'] : [];
            return (
              <Pressable
                key={day}
                onPress={() => onSelect(day)}
                disabled={future}
                accessibilityRole="button"
                accessibilityLabel={spokenDay(t, day, today, kinds, stools.get(day))}
                accessibilityState={{ selected: isSelected, disabled: future }}
                style={({ pressed }) => [styles.day, outside && styles.outside, (future || pressed) && styles.faded]}>
                <View style={[styles.circle, { width: size, height: size }, signs.length > 0 && styles.withSign]}>
                  {/* One stripe per kind of stool; one kind fills the circle. */}
                  <View style={styles.stripes}>
                    {results.map((r) => (
                      <View key={r} testID={`day-${day}-${r}`} style={[styles.stripe, styles[r]]} />
                    ))}
                  </View>
                  <AppText
                    weight={day === today || isSelected ? 'black' : 'extraBold'}
                    variant={numberSize}
                    color={ink}
                    style={day === today && styles.today}>
                    {dayNumber(day)}
                  </AppText>
                  {signs.length > 0 ? (
                    <View style={styles.signs}>
                      {signs.map((s) => (
                        <SignMark key={s} sign={s} color={ink} testID={`sign-${day}-${s}`} />
                      ))}
                    </View>
                  ) : null}
                </View>
                {isSelected ? <View pointerEvents="none" style={[styles.ring, { width: ringSize, height: ringSize }]} /> : null}
              </Pressable>
            );
          })}
        </View>
      ))}
      {/* What the colours and signs mean. Hidden from TalkBack, which hears the words per day. */}
      <View style={styles.key} aria-hidden>
        {/* The three results stay on one line together (keyFit). */}
        <View style={[styles.keyRow, fit ? { columnGap: fit.gap } : styles.keyWraps]} testID="results-key">
          {KEY.map(({ text, color, sign }) => (
            <KeyItem key={text} label={t(text)} color={color} sign={sign} variant={fit?.variant ?? 'label'} />
          ))}
        </View>
        <View style={[styles.keyRow, styles.keyWraps]}>
          {OTHER_KEY.map(({ text, color, sign }) => (
            <KeyItem key={text} label={t(text)} color={color} sign={sign} variant={fit?.variant ?? 'label'} />
          ))}
        </View>
      </View>
    </View>
  );
}

type KeyItemProps = { label: string; color: ColorName; sign?: Sign; variant: 'small' | 'label' };
function KeyItem({ label, color, sign, variant }: KeyItemProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.keyItem}>
      <View style={[styles.keyCircle, { backgroundColor: colors[color] }]}>
        {sign ? <SignMark sign={sign} color={color === 'quiet' ? 'text' : 'onColour'} /> : null}
      </View>
      <AppText weight="extraBold" variant={variant}>
        {label}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  grid: { gap: spacing.xs },
  week: { flexDirection: 'row' },
  letter: { flex: 1, textAlign: 'center' },
  day: { flex: 1, minHeight: touchTarget + spacing.xs, alignItems: 'center', justifyContent: 'center' },
  circle: {
    borderRadius: radii.pill,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.quiet,
  },
  stripes: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, flexDirection: 'row' },
  stripe: { flex: 1 },
  hard: { backgroundColor: colors[RESULT_COLOR.hard] },
  healthy: { backgroundColor: colors[RESULT_COLOR.healthy] },
  loose: { backgroundColor: colors[RESULT_COLOR.loose] },
  signs: { position: 'absolute', bottom: 3, flexDirection: 'row' },
  // The number moves up a touch to make room for the sign.
  withSign: { paddingBottom: spacing.xs },
  // Round the outside, so nothing moves when a day is chosen.
  ring: {
    position: 'absolute',
    borderRadius: radii.pill,
    borderWidth: edge.picked,
    borderColor: colors.selectedEdge,
  },
  today: { textDecorationLine: 'underline' },
  outside: { opacity: 0.45 },
  faded: { opacity: 0.35 },
  key: { gap: spacing.xs, marginTop: spacing.sm },
  keyRow: { flexDirection: 'row' },
  keyWraps: { flexWrap: 'wrap', columnGap: spacing.gap, rowGap: spacing.xs },
  keyItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  keyCircle: { width: KEY_DOT, height: KEY_DOT, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
}));
