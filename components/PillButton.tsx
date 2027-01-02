// =============================================================================
// components/PillButton.tsx: Loobly's buttons
// -----------------------------------------------------------------------------
// Flat, with fully round ends, in sentence case ("Save"). Two looks:
//   main    the one thing this screen is for. One per screen.
//   second  a small action in a list, in soft green ("Log it").
// The second action on a screen or in a pop-up is a TextLink instead.
// Pressed = a slightly different shade, straight away. Nothing moves.
//
// Usage:
//   <PillButton label="Save" size="lg" onPress={save} />
//   <PillButton label="Log it" variant="second" onPress={...} />   // 44 high, in a list
// =============================================================================

import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/hooks/useTheme';
import { buttonHeight, radii, spacing, touchTarget, type ColorName } from '@/theme';

export type ButtonVariant = 'main' | 'second' | 'onColour';

export const BUTTON_COLORS: Record<ButtonVariant, { face: ColorName; pressed: ColorName; text: ColorName }> = {
  main: { face: 'main', pressed: 'mainPressed', text: 'onMain' },
  second: { face: 'soft', pressed: 'softPressed', text: 'text' },
  onColour: { face: 'page', pressed: 'quiet', text: 'text' }, // on a coloured area
};

type PillButtonProps = {
  /** Text on the button. Also used as the screen-reader label by default. */
  label: string;
  /** What happens when the button is tapped. */
  onPress: () => void;
  variant?: ButtonVariant;
  /** 'lg' (64 high, full width) for a screen's main action; 'md' (44) inside lists. */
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
      <AppText weight={size === 'lg' ? 'black' : 'extraBold'} variant={size === 'lg' ? 'heading' : 'small'} color={look.text} style={styles.label}>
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
