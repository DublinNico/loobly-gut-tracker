// =============================================================================
// components/RoundButton.tsx: a round icon button (close, − and +, ‹ and ›)
// -----------------------------------------------------------------------------
// Never less than 44dp to tap. `look`: 'page' on a coloured top, 'soft' on the
// page, 'none' for just the icon.
// =============================================================================
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/hooks/useTheme';
import { radii, touchTarget } from '@/theme';

type RoundButtonProps = {
  icon: 'close' | 'minus' | 'plus' | 'back' | 'forward';
  /** What TalkBack says. */
  label: string;
  onPress: () => void;
  look?: 'page' | 'soft' | 'none';
  /** The circle's size in dp: 44 or more. */
  size?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

const PATH = {
  close: 'M6 6l12 12M18 6L6 18',
  minus: 'M6 12h12',
  plus: 'M6 12h12M12 6v12',
  back: 'M15 5l-7 7 7 7',
  forward: 'M9 5l7 7-7 7',
} as const;

export function RoundButton({ icon, label, onPress, look = 'page', size = touchTarget, disabled = false, style }: RoundButtonProps) {
  const { colors } = useTheme();
  const face = { page: colors.page, soft: colors.soft, none: 'transparent' }[look];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.circle,
        { width: size, height: size, backgroundColor: pressed ? colors.softPressed : face },
        disabled && styles.off,
        style,
      ]}>
      <Svg width={22} height={22} viewBox="0 0 24 24" aria-hidden>
        <Path d={PATH[icon]} stroke={colors.text} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  circle: { borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.3 },
});
