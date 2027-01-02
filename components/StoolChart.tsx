// =============================================================================
// components/StoolChart.tsx: the week or month of stools on Insights
// -----------------------------------------------------------------------------
// Stage 11 (FR-15 #19). A dot for each kind of stool a day had, higher = looser,
// on a green band that marks the healthy types (3 and 4):
//   Loose               (6)
//   Healthy ==(4)==(3)=======(4)===   <- the band runs to both screen edges
//   Hard            (2)       ( - )   <- a ring with a dash: nothing passed
//            M    T    W   T   F
// Height and words carry the meaning as well as the colour. A month has no room
// for numbers, so its dots get a thin dark edge to stand out on the band.
//
// The sizes come from stoolChartLayout (lib/layout.ts). TalkBack hears a week day
// by day, and a month as one sentence.
// =============================================================================
import { useWindowDimensions, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { PopIn } from '@/components/PopIn';
import { useLanguage } from '@/hooks/useLanguage';
import { makeStyles, useTheme } from '@/hooks/useTheme';
import { dayNumber, weekdayLetter, type CalendarView } from '@/lib/calendar';
import { joinedDays, spokenChartDay, spokenMonth, type ChartDay } from '@/lib/insights/stoolChart';
import { dotNumber, stoolChartLayout } from '@/lib/layout';
import { edge, radii, screenEdge, typeScale } from '@/theme';

/** Between one day's dot and the next, so a whole chart is in place in about half a second. */
const STAGGER_MS = { week: 40, month: 8 } as const;
/** The lines fade in once the dots are there. */
const LINES_DELAY_MS = 300;

/** The words beside the chart, each in the middle of its types. 0 is the "nothing passed" row. */
const ZONES = [
  { result: 'loose', middle: 6 },
  { result: 'healthy', middle: 3.5 },
  { result: 'hard', middle: 1.25 },
] as const;

type StoolChartProps = { days: readonly ChartDay[]; view: CalendarView; today: string };

export function StoolChart({ days, view, today }: StoolChartProps) {
  const { t } = useLanguage();
  const styles = useStyles();
  const { colors } = useTheme();
  const { width: screenWidth, fontScale } = useWindowDimensions();
  const width = screenWidth - 2 * screenEdge;
  const { share, dot, height, x, y } = stoolChartLayout(width, days.length, fontScale);
  const isWeek = view === 'week';
  const lineHeight = (variant: 'small' | 'label') => typeScale[variant].lineHeight * fontScale;
  const daysHeight = lineHeight('small');
  /** A box of this size with its middle on that day and type. */
  const at = (i: number, type: number, size: number) => ({
    position: 'absolute' as const,
    left: x(i) - size / 2,
    top: y(type) - size / 2,
    width: size,
    height: size,
  });

  return (
    <View
      style={{ height: height + daysHeight }}
      testID="stool-chart"
      accessible={!isWeek}
      accessibilityLabel={isWeek ? undefined : spokenMonth(t, days)}>
      {/* The drawing, hidden from TalkBack, which hears the words instead. */}
      <View style={styles.fill} aria-hidden>
        <View style={[styles.band, { top: y(4.5), height: y(2.5) - y(4.5) }]} />
        {ZONES.map(({ result, middle }) => (
          <AppText
            key={result}
            weight="black"
            variant="label"
            style={[styles.zone, { top: y(middle) - lineHeight('label') / 2 }]}>
            {t(`results.${result}`)}
          </AppText>
        ))}

        {/* A new key per view, so the lines and dots come in again after Week/Month. */}
        <PopIn key={`lines-${view}`} delay={LINES_DELAY_MS} from={1} style={styles.fill}>
          <Svg width={width} height={height}>
            {joinedDays(days).map((i) => (
              <Line
                key={days[i].day}
                testID="chart-line"
                x1={x(i)}
                y1={y(days[i].dots[0].average)}
                x2={x(i + 1)}
                y2={y(days[i + 1].dots[0].average)}
                stroke={colors.text}
                strokeWidth={isWeek ? 4 : 2}
              />
            ))}
          </Svg>
        </PopIn>

        {days.map(({ day, dots, tried }, i) => {
          const delay = i * STAGGER_MS[view];
          return [
            ...dots.map(({ result, average }) => {
              const number = isWeek ? dotNumber(average, dot, fontScale) : null;
              return (
                <PopIn
                  key={`${view}-${day}-${result}`}
                  delay={delay}
                  from={0}
                  testID={`dot-${day}-${result}`}
                  style={[styles.dot, at(i, average, dot), { backgroundColor: colors[result] }, !isWeek && styles.edged]}>
                  {number ? (
                    <AppText weight="black" variant={number.variant} color="onColour">
                      {number.text}
                    </AppText>
                  ) : null}
                </PopIn>
              );
            }),
            tried ? (
              <PopIn
                key={`${view}-${day}-tried`}
                delay={delay}
                from={0}
                testID={`tried-${day}`}
                style={[styles.dot, styles.ring, at(i, 0, dot), !isWeek && styles.edged]}>
                {isWeek ? <View style={styles.dash} /> : null}
              </PopIn>
            ) : null,
          ];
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
              style={[styles.day, { top: height, left: x(i) - box / 2, width: box }]}>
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
              style={[styles.column, { left: x(i) - share / 2, width: share }]}
            />
          ))
        : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  band: { position: 'absolute', left: -screenEdge, right: -screenEdge, backgroundColor: colors.soft },
  zone: { position: 'absolute', left: 0 },
  dot: { borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  edged: { borderWidth: 1, borderColor: colors.text },
  ring: { backgroundColor: colors.page, borderWidth: edge.picked, borderColor: colors.text },
  dash: { width: '40%', height: edge.picked, borderRadius: radii.pill, backgroundColor: colors.text },
  day: { position: 'absolute', textAlign: 'center' },
  column: { position: 'absolute', top: 0, bottom: 0 },
}));
