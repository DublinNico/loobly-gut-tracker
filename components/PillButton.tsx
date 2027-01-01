// =============================================================================
// components/PillButton.tsx: Loobly's buttons
// -----------------------------------------------------------------------------
// Flat, with fully round ends, in sentence case ("Save"). Two looks:
//   main    the one thing this screen is for. One per screen.
//   second  everything else, in a soft neutral.
// Pressed = a slightly different shade, straight away. Nothing moves.
//
// Usage:
//   <PillButton label="Save" size="lg" onPress={save} />
//   <PillButton label="Nothing passed" size="lg" variant="second" onPress={...} />
//   <PillButton label="Edit" variant="second" onPress={...} />   // 44 high, inside a card
// =============================================================================

import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/hooks/useTheme';
import { buttonHeight, radii, spacing, touchTarget, type ColorName } from '@/theme';

export type ButtonVariant = 'main' | 'second';

export const BUTTON_COLORS: Record<ButtonVariant, { face: ColorName; pressed: ColorName; text: ColorName }> = {
  main: { face: 'main', pressed: 'mainPressed', text: 'onMain' },
  second: { face: 'second', pressed: 'secondPressed', text: 'text' },
};

type PillButtonProps = {
  /** Text on the button. Also used as the screen-reader label by default. */
  label: string;
  /** What happens when the button is tapped. */
  onPress: () => void;
  variant?: ButtonVariant;
  /** 'lg' (60 high) for a screen's big actions; 'md' (44) inside cards and lists. */
  size?: 'md' | 'lg';
  /** A disabled button is faded and can't be pressed. */
  disabled?: boolean;
  /**
   * Optional: what a tap on the DISABLED button does (e.g. jump to what's
   * missing). It still looks and reads as disabled, and onPress never runs.
   */
  onPressDisabled?: () => void;
  /** Screen-reader text, if it should differ from `label`. */
  accessibilityLabel?: string;
  /** Extra layout styles from the parent, e.g. { flex: 1 } in a row. */
  style?: StyleProp<ViewStyle>;
};

export function PillButton({
  label,
  onPress,
  variant = 'main',
  size = 'md',
  disabled = false,
  onPressDisabled,
  accessibilityLabel,
  style,
}: PillButtonProps) {
  const { colors } = useTheme();
  const look = BUTTON_COLORS[variant];
  return (
    <Pressable
      onPress={disabled ? onPressDisabled : onPress}
      // Disabled with onPressDisabled: still tappable, but only for that.
      // (Pressable copies its own `disabled` into the TalkBack state, so we
      // pass undefined then: TalkBack keeps hearing "disabled" from below.)
      disabled={disabled && !onPressDisabled ? true : undefined}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.base,
        size === 'lg' && styles.large,
        { backgroundColor: colors[pressed && !disabled ? look.pressed : look.face] },
        disabled && styles.disabled,
        style, // the parent's layout goes last
      ]}>
      <AppText weight="extraBold" variant={size === 'lg' ? 'button' : 'small'} color={look.text} style={styles.label}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: touchTarget,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  large: { minHeight: buttonHeight },
  label: { textAlign: 'center' }, // long labels wrap onto a new line, centred
  disabled: { opacity: 0.5 },
});
