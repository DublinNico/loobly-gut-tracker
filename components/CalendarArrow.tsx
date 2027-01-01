// =============================================================================
// components/CalendarArrow.tsx: back or forward one week or month, for History
// -----------------------------------------------------------------------------
// Stage 9a (FR-29 #63). A plain arrow in a round, 44dp touch area. Faded and not
// tappable when there's nowhere to go (no weeks or months after today's).
// =============================================================================

import { Pressable, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors, touchTarget } from '@/theme';

const PATH = { back: 'M15 5l-7 7 7 7', forward: 'M9 5l7 7-7 7' } as const;

type CalendarArrowProps = {
  direction: keyof typeof PATH;
  /** What TalkBack says, e.g. "Previous week". */
  label: string;
  onPress: () => void;
  disabled?: boolean;
};

export function CalendarArrow({ direction, label, onPress, disabled = false }: CalendarArrowProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.arrow, pressed && styles.pressed, disabled && styles.off]}>
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" aria-hidden>
        <Path d={PATH[direction]} stroke={colors.ink} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  arrow: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: touchTarget / 2 },
  pressed: { backgroundColor: colors.track },
  off: { opacity: 0.3 },
});
