// =============================================================================
// components/SleepStepper.tsx: "Sleep last night" on the check-in screen
// (Stage 7b, FR-04 Scenario 3)
// -----------------------------------------------------------------------------
//   Sleep last night    ( − )  7.5 h  ( + )     half an hour per tap, 0 to 24
//   Clear               <- ClearSleep, only once there's an answer
//
// Starts at "–" (not answered), never a made-up 7 hours: the first tap on
// either button starts at 7. "Clear" goes back to not answered.
// The screen owns the value; the rules are in lib/checkIn.ts (stepSleep).
// Soft round buttons, so Done stays the one solid button.
// =============================================================================

import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { RoundButton } from '@/components/RoundButton';
import { TextLink } from '@/components/TextLink';
import { useLanguage } from '@/hooks/useLanguage';
import { sleepText, stepSleep } from '@/lib/checkIn';
import { spacing } from '@/theme';

type SleepStepperProps = {
  /** Hours slept, or null = not answered. */
  hours: number | null;
  onChange: (hours: number | null) => void;
};

export function SleepStepper({ hours, onChange }: SleepStepperProps) {
  const { t } = useLanguage();
  return (
    <View style={styles.box}>
      <RoundButton icon="minus" look="soft" size={ROUND} label={t('checkIn.lessSleep')} onPress={() => onChange(stepSleep(hours, -1))} />
      {/* Live region: TalkBack reads the new hours after each tap. */}
      <AppText
        weight="black"
        variant="question"
        style={styles.hours}
        accessibilityLiveRegion="polite"
        accessibilityLabel={hours === null ? t('checkIn.hoursNotAnswered') : t('checkIn.hoursSpoken', { count: hours })}>
        {sleepText(t, hours)}
      </AppText>
      <RoundButton icon="plus" look="soft" size={ROUND} label={t('checkIn.moreSleep')} onPress={() => onChange(stepSleep(hours, 1))} />
    </View>
  );
}

/** Back to "not answered". Under the heading, only once there's an answer. */
export function ClearSleep({ onPress }: { onPress: () => void }) {
  const { t } = useLanguage();
  return <TextLink label={t('checkIn.clear')} size="sm" accessibilityLabel={t('checkIn.clearSpoken')} onPress={onPress} style={styles.clear} />;
}

const ROUND = 52;

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  hours: { minWidth: 64, textAlign: 'center' },
  clear: { alignSelf: 'flex-start', paddingHorizontal: 0 },
});
