// =============================================================================
// components/WeekCircles.tsx: "5 days in a row", this week, and the XP earned
// -----------------------------------------------------------------------------
//   5 days in a row            (+10 XP)
//   (tick) (tick) (tick) ( ) ( ) ( ) ( )
//     M      T      W     T   F   S   S
// On Saved (FR-13 #17, FR-14 #18). A day is ticked only if it has a log, this
// entry included. It pops in 300ms after it appears (components/PopIn.tsx);
// nothing waits for it. Saved leaves it out beside a GP card.
// =============================================================================
import { useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { LogIcon } from '@/components/LogIcon';
import { PopIn } from '@/components/PopIn';
import { useLanguage } from '@/hooks/useLanguage';
import { makeStyles } from '@/hooks/useTheme';
import { weekdayLetter, weekdayName, weekOf } from '@/lib/calendar';
import { weekCircle } from '@/lib/layout';
import { streakLabel } from '@/lib/streak';
import { radii, spacing } from '@/theme';

type WeekCirclesProps = {
  /** Days in a row; null = couldn't be read. */
  streak: number | null;
  /** Every day with a log; null = couldn't be read. */
  days: readonly string[] | null;
  today: string;
  /** XP this one log earned. */
  xpEarned: number;
};

export function WeekCircles({ streak, days, today, xpEarned }: WeekCirclesProps) {
  const styles = useStyles();
  const { t } = useLanguage();
  const circle = weekCircle(useWindowDimensions().width);
  const logged = new Set(days);
  const week = weekOf(today);
  const done = week.filter((d) => logged.has(d)).map((d) => weekdayName(t, d));
  return (
    <PopIn style={styles.box} testID="reward-tiles">
      <View style={styles.top}>
        <View style={styles.streak} accessible accessibilityLabel={streak === null ? t('streak.spokenNotLoaded') : t('streak.spoken', { days: streakLabel(t, streak) })}>
          <AppText weight="black" variant="heading">
            {streak === null ? t('streak.notLoaded') : t('streak.inARow', { count: streak })}
          </AppText>
        </View>
        <View style={styles.xp} accessible accessibilityLabel={t('saved.xpEarnedSpoken', { xp: xpEarned })}>
          <AppText weight="black" color="onColour">
            {t('saved.xpEarned', { xp: xpEarned })}
          </AppText>
        </View>
      </View>
      {days ? (
        <View style={styles.week} accessible accessibilityLabel={done.length > 0 ? t('saved.weekSpoken', { days: done.join(', ') }) : t('saved.weekNone')}>
          {week.map((day) => (
            <View key={day} style={styles.day}>
              <View style={[styles.circle, { width: circle, height: circle }, logged.has(day) && styles.filled]} testID={`week-${day}-${logged.has(day) ? 'logged' : 'empty'}`}>
                {logged.has(day) ? <LogIcon icon="tick" size={22} color="onColour" /> : null}
              </View>
              <AppText weight="black" variant="small">
                {weekdayLetter(t, day)}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
    </PopIn>
  );
}

const useStyles = makeStyles((colors) => ({
  box: { alignSelf: 'stretch', gap: spacing.gap },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  streak: { flexShrink: 1 },
  xp: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radii.pill, backgroundColor: colors.mood },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { flexShrink: 1, alignItems: 'center', gap: spacing.xs },
  circle: { borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.track },
  filled: { backgroundColor: colors.yellow },
}));
