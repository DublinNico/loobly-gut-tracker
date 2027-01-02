// =============================================================================
// components/BarChart.tsx: the week or month of stools on Insights
// -----------------------------------------------------------------------------
// Stage 11b (FR-15 #19). One bar a day, and the taller it is, the looser the stool:
//              ___
//    ___      |6  |
//   |4  | ___ |   |
//   |   ||2  ||   |  _     <- a very short bar: tried, nothing passed
//     M    T    W    T
//   (o) Constipated  (o) Healthy  (o) Loose
// A day with more than one kind of stool gets a thinner bar for each, never one
// average for the day. Height and numbers carry the meaning as well as the colour.
//
// The sizes come from barLayout and barNumber (lib/layout.ts). TalkBack hears a
// week day by day, and a month as one sentence.
// =============================================================================
import { useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { PopIn } from '@/components/PopIn';
import { useLanguage } from '@/hooks/useLanguage';
import { makeStyles, useTheme } from '@/hooks/useTheme';
import { dayNumber, weekdayLetter, type CalendarView } from '@/lib/calendar';
import { spokenChartDay, spokenMonth, type ChartDay } from '@/lib/insights/stoolChart';
import { BAR_AREA, barHeight, barLayout, barNumber, KEY_DOT, keyFit, NUMBER_OVERHANG, TRIED_BAR } from '@/lib/layout';
import { STOOL_RESULTS, type StoolResult } from '@/lib/stoolDays';
import { edge, radii, screenEdge, spacing, typeScale } from '@/theme';

/** Between one day's bar and the next, so a whole chart is in place in about half a second. */
const STAGGER_MS = { week: 40, month: 8 } as const;

type BarChartProps = { days: readonly ChartDay[]; view: CalendarView; today: string };
type Bar = { id: string; height: number; color: StoolResult; average: number | null };

/** A day's bars, hard to loose. "Nothing passed" comes first: it's a sign of constipation. */
function barsOf({ day, kinds, tried }: ChartDay): Bar[] {
  const bars = kinds.map(({ result, average }): Bar => ({
    id: `bar-${day}-${result}`,
    height: barHeight(average),
    color: result,
    average,
  }));
  return tried ? [{ id: `tried-${day}`, height: TRIED_BAR, color: 'hard', average: null }, ...bars] : bars;
}

export function BarChart({ days, view, today }: BarChartProps) {
  const { t } = useLanguage();
  const styles = useStyles();
  const { colors } = useTheme();
  const { width: screenWidth, fontScale } = useWindowDimensions();
  const { share, barWidth, barLeft } = barLayout(screenWidth - 2 * screenEdge, days.length);
  const isWeek = view === 'week';
  const key = STOOL_RESULTS.map((result) => ({ result, word: t(`results.${result}`) }));
  const fit = keyFit(key.map((k) => k.word), screenWidth - 2 * screenEdge, fontScale);
  const lineHeight = (variant: 'body' | 'small' | 'label') => typeScale[variant].lineHeight * fontScale;
  const daysHeight = lineHeight('small') + spacing.xs;

  return (
    <View style={styles.chart}>
      <View
        style={{ height: BAR_AREA + daysHeight }}
        testID="stool-chart"
        accessible={!isWeek}
        accessibilityLabel={isWeek ? undefined : spokenMonth(t, days)}>
        {/* The drawing, hidden from TalkBack, which hears the words instead. */}
        <View style={styles.fill} aria-hidden>
          <View style={[styles.base, { top: BAR_AREA }]} />
          {days.map((day, i) => {
            const bars = barsOf(day);
            return bars.map(({ id, height, color, average }, j) => {
              const width = barWidth(bars.length);
              const number = isWeek && average !== null ? barNumber(average, width, height, fontScale) : null;
              return (
                // A new key per view, so the bars grow again after Week/Month.
                <PopIn
                  key={`${view}-${id}`}
                  testID={id}
                  delay={i * STAGGER_MS[view]}
                  from={0}
                  style={[
                    styles.bar,
                    {
                      left: barLeft(i, j, bars.length),
                      top: BAR_AREA - height,
                      width,
                      height,
                      borderRadius: Math.min(radii.chip, width / 2, height / 2),
                      backgroundColor: colors[color],
                    },
                  ]}>
                  {number ? (
                    <AppText
                      weight="black"
                      variant={number.variant}
                      color={number.inside ? 'onColour' : 'text'}
                      style={[styles.number, { top: number.inside ? spacing.xxs : -lineHeight(number.variant) }]}>
                      {number.text}
                    </AppText>
                  ) : null}
                </PopIn>
              );
            });
          })}

          {days.map(({ day }, i) => {
            // A week has a letter for each day; a month the 1st, 8th, 15th, 22nd and 29th.
            if (!isWeek && dayNumber(day) % 7 !== 1) return null;
            const box = isWeek ? share : 7 * share;
            return (
              <AppText
                key={day}
                weight="black"
                variant="small"
                style={[styles.day, { top: BAR_AREA + spacing.xs, left: (i + 0.5) * share - box / 2, width: box }]}>
                {isWeek ? weekdayLetter(t, day) : dayNumber(day)}
              </AppText>
            );
          })}
        </View>

        {/* One TalkBack stop per day, over its column. */}
        {isWeek
          ? days.map((d, i) => (
              <View
                key={d.day}
                accessible
                accessibilityLabel={spokenChartDay(t, d, today)}
                style={[styles.column, { left: i * share, width: share }]}
              />
            ))
          : null}
      </View>

      {/* What the colours mean. Hidden from TalkBack, which hears the words per day. */}
      <View style={[styles.key, fit ? { columnGap: fit.gap } : styles.keyWraps]} testID="chart-key" aria-hidden>
        {key.map(({ result, word }) => (
          <View key={result} style={styles.keyItem}>
            <View style={[styles.keyDot, { backgroundColor: colors[result] }]} />
            <AppText weight="extraBold" variant={fit?.variant ?? 'label'}>
              {word}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  chart: { gap: spacing.gap },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  // The line the bars stand on, so an empty day still looks like a day.
  base: { position: 'absolute', left: 0, right: 0, height: edge.chip, backgroundColor: colors.track },
  bar: { position: 'absolute', transformOrigin: 'bottom' }, // grows up from the line
  number: { position: 'absolute', left: -NUMBER_OVERHANG, right: -NUMBER_OVERHANG, textAlign: 'center' },
  day: { position: 'absolute', textAlign: 'center' },
  column: { position: 'absolute', top: 0, bottom: 0 },
  key: { flexDirection: 'row', justifyContent: 'center' },
  keyWraps: { flexWrap: 'wrap', columnGap: spacing.sm, rowGap: spacing.xs },
  keyItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  keyDot: { width: KEY_DOT, height: KEY_DOT, borderRadius: radii.pill },
}));
