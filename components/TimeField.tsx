// =============================================================================
// components/TimeField.tsx: "When was it?" on a log added to a past day
// -----------------------------------------------------------------------------
// Stage 9b (FR-29 #63). Shows the day, and a row that opens the phone's own
// clock. It starts as "Choose a time", never a guessed one: a wrong time would
// spoil comparing meals with heartburn later. Draws nothing on an ordinary log.
//
// Android only, like the app: on the web preview the clock doesn't open.
// =============================================================================

import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import type { EntryTime } from '@/hooks/useEntryTime';
import { useLanguage } from '@/hooks/useLanguage';
import { makeStyles, useTheme } from '@/hooks/useTheme';
import { clockText, momentOn } from '@/lib/backdate';
import { dayLabel } from '@/lib/calendar';
import { radii, rowHeight, spacing } from '@/theme';

/** Any day when the clocks don't change, so the clock can show every time. */
const PLAIN_DAY = '2024-01-15';

export function TimeField({ when }: { when: EntryTime }) {
  const { t } = useLanguage();
  const styles = useStyles();
  const { colors } = useTheme();
  const { day, today, time, error, choose } = when;
  if (day === null) return null;
  const dayName = dayLabel(t, day, today);

  function openClock() {
    const now = new Date();
    DateTimePickerAndroid.open({
      mode: 'time',
      is24Hour: true,
      // Where the hands start. Nothing is chosen until the user taps OK.
      value: momentOn(PLAIN_DAY, time ?? { hour: now.getHours(), minute: now.getMinutes() }),
      onValueChange: (_event, picked) => choose({ hour: picked.getHours(), minute: picked.getMinutes() }),
    });
  }

  return (
    <View style={styles.group}>
      <AppText weight="black" variant="heading" accessibilityRole="header">
        {t('time.title')}
      </AppText>
      <Pressable
        onPress={openClock}
        accessibilityRole="button"
        accessibilityLabel={time ? t('time.spokenChange', { day: dayName, time: clockText(time) }) : t('time.spokenChoose', { day: dayName })}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" aria-hidden>
          <Circle cx={12} cy={12} r={9} stroke={colors.text} strokeWidth={2.5} />
          <Path d="M12 7v5l3.5 2" stroke={colors.text} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
        <AppText style={styles.day}>{dayName}</AppText>
        <AppText weight="extraBold">
          {time ? clockText(time) : t('time.choose')}
        </AppText>
      </Pressable>
      {error ? (
        <AppText color="brickText" accessibilityLiveRegion="polite">
          {t(error)}
        </AppText>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  group: { gap: spacing.sm },
  row: {
    minHeight: rowHeight,
    flexDirection: 'row',
    flexWrap: 'wrap', // a very large font puts the time under the day
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.field,
    backgroundColor: colors.quiet,
  },
  pressed: { backgroundColor: colors.track },
  day: { flexGrow: 1 },
}));
