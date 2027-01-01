// =============================================================================
// components/SleepStepper.tsx: "Sleep last night" on the check-in screen
// (Stage 7b, FR-04 Scenario 3)
// -----------------------------------------------------------------------------
//   [ − ]      7.5 h      [ + ]        half an hour per tap, 0 to 24
//                              Clear   <- only once there's an answer
//
// Starts at "–" (not answered), never a made-up 7 hours: the first tap on
// either button starts at 7. "Clear" goes back to not answered.
// The screen owns the value; the rules are in lib/checkIn.ts (stepSleep).
// Soft round buttons, so Done stays the one solid button.
// =============================================================================

import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { RoundButton } from '@/components/RoundButton';
import { sleepText, stepSleep } from '@/lib/checkIn';
import { spacing, touchTarget } from '@/theme';

type SleepStepperProps = {
  /** Hours slept, or null = not answered. */
  hours: number | null;
  onChange: (hours: number | null) => void;
};

export function SleepStepper({ hours, onChange }: SleepStepperProps) {
  return (
    <View>
      <Card shape="row" style={styles.box}>
        <RoundButton icon="minus" look="soft" label="Less sleep" onPress={() => onChange(stepSleep(hours, -1))} />
        {/* Live region: TalkBack reads the new hours after each tap. */}
        <AppText
          weight="black"
          variant="big"
          accessibilityLiveRegion="polite"
          accessibilityLabel={hours === null ? 'Sleep, not answered' : `${hours} hours of sleep`}>
          {sleepText(hours)}
        </AppText>
        <RoundButton icon="plus" look="soft" label="More sleep" onPress={() => onChange(stepSleep(hours, 1))} />
      </Card>
      {hours !== null ? (
        <Pressable
          onPress={() => onChange(null)}
          accessibilityRole="button"
          accessibilityLabel="Clear sleep"
          style={styles.clear}>
          <AppText weight="extraBold" variant="small" color="muted" style={styles.clearText}>
            Clear
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.gap },
  clear: { alignSelf: 'flex-end', minHeight: touchTarget, minWidth: touchTarget, alignItems: 'center', justifyContent: 'center' },
  clearText: { textDecorationLine: 'underline' },
});
