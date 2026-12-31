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
// Teal = sleep. Tint buttons, so DONE stays the one solid button.
// =============================================================================

import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { sleepText, stepSleep } from '@/lib/checkIn';
import { colors, radii, spacing, touchTarget } from '@/theme';

type SleepStepperProps = {
  /** Hours slept, or null = not answered. */
  hours: number | null;
  onChange: (hours: number | null) => void;
};

export function SleepStepper({ hours, onChange }: SleepStepperProps) {
  return (
    <View>
      <View style={styles.box}>
        <StepButton label="Less sleep" icon="M6 12h12" onPress={() => onChange(stepSleep(hours, -1))} />
        {/* Live region: TalkBack reads the new hours after each tap. */}
        <AppText
          weight="black"
          variant="title"
          color="tealShadow"
          accessibilityLiveRegion="polite"
          accessibilityLabel={hours === null ? 'Sleep, not answered' : `${hours} hours of sleep`}>
          {sleepText(hours)}
        </AppText>
        <StepButton label="More sleep" icon="M6 12h12M12 6v12" onPress={() => onChange(stepSleep(hours, 1))} />
      </View>
      {hours !== null ? (
        <Pressable
          onPress={() => onChange(null)}
          accessibilityRole="button"
          accessibilityLabel="Clear sleep"
          style={styles.clear}>
          <AppText weight="extraBold" variant="small" color="tealShadow">
            Clear
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

function StepButton({ label, icon, onPress }: { label: string; icon: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.step, pressed && styles.stepPressed]}>
      <Svg width={24} height={24} viewBox="0 0 24 24" aria-hidden>
        <Path d={icon} stroke={colors.tealShadow} strokeWidth={3} strokeLinecap="round" />
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.sm,
    borderRadius: radii.lg,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  step: {
    width: touchTarget + spacing.sm,
    height: touchTarget + spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    borderWidth: 2,
    borderColor: colors.teal,
    backgroundColor: colors.tealTint,
  },
  stepPressed: { backgroundColor: colors.card },
  clear: { alignSelf: 'flex-end', minHeight: touchTarget, minWidth: touchTarget, alignItems: 'center', justifyContent: 'center' },
});
