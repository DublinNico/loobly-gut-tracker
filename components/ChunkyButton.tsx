// =============================================================================
// components/ChunkyButton.tsx — Loobly's main button
// -----------------------------------------------------------------------------
// A solid coloured button with a thicker, darker bottom border, so it looks
// like a physical key. When you press it, it moves down 3px and the bottom
// border shrinks: it looks pushed in (issue #2, Scenario 2).
//
// Usage:
//   <ChunkyButton label="Save" onPress={save} />                 // olive (primary)
//   <ChunkyButton label="Meal" variant="terracotta" icon={…} />
//   <ChunkyButton label="Tried, nothing passed" variant="outline" />
//
// Design principle: one solid primary button per screen. Other actions should
// use 'outline' (or a lighter variant) so the main action stands out.
// =============================================================================

import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/AppText';
import { buttonVariants, chunky, colors, radii, spacing, touchTarget, typeScale, type ButtonVariant } from '@/theme';

// Vertical padding inside the button (12dp).
const PADDING_VERTICAL = spacing.sm + spacing.xs;
// The screens' big buttons (SAVE, CONTINUE) are 54dp tall in every wireframe.
// Less padding keeps them there; a larger font can still make them taller.
const BIG_HEIGHT = 54;
const PADDING_BY_SIZE = { md: PADDING_VERTICAL, lg: spacing.sm, besideSave: spacing.xxs } as const;
// How much thinner the bottom border gets when pressed (5 - 2 = 3dp).
const BORDER_LOSS = chunky.borderBottom - chunky.borderBottomPressed;

/**
 * The parts of the style that change while the button is held down.
 * A separate pure function so tests can check it without a real finger.
 *
 * Pressed: thinner bottom border + the whole button moved down 3dp. The
 * border loses 3dp, so the bottom padding gains 3dp: the button's height
 * stays the same. (translateY only moves how it LOOKS; it doesn't change
 * layout, so without the extra padding the button would get 3dp shorter and
 * everything below it would jump up.)
 */
export function chunkyPressStyle(pressed: boolean, padding: number = PADDING_VERTICAL) {
  return {
    borderBottomWidth: pressed ? chunky.borderBottomPressed : chunky.borderBottom,
    paddingBottom: pressed ? padding + BORDER_LOSS : padding,
    transform: [{ translateY: pressed ? chunky.pressShift : 0 }],
  };
}

// The props (inputs) this component accepts. `?` means optional.
type ChunkyButtonProps = {
  /** Text on the button. Also used as the screen-reader label by default. */
  label: string;
  /** What happens when the button is tapped. */
  onPress: () => void;
  /** Colour style. Defaults to 'olive', the primary action colour. */
  variant?: ButtonVariant;
  /** Optional icon shown above the label (Android Material Symbol names). */
  icon?: SymbolViewProps['name'];
  /**
   * 'lg' for big screen actions (SAVE), 'md' for everything else, and
   * 'besideSave' for the second button in a footer: as tall as SAVE, with
   * small text, so even a two-line label fits.
   */
  size?: keyof typeof PADDING_BY_SIZE;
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

export function ChunkyButton({
  label,
  onPress,
  variant = 'olive', // default values for optional props
  icon,
  size = 'md',
  disabled = false,
  onPressDisabled,
  accessibilityLabel,
  style,
}: ChunkyButtonProps) {
  // Look up this variant's three colours (face, bottom border, text).
  const variantColors = buttonVariants[variant];
  const textColor = variantColors.text;

  return (
    <Pressable
      onPress={disabled ? onPressDisabled : onPress}
      // Disabled with onPressDisabled: still tappable, but only for that.
      // (Pressable copies its own `disabled` into the TalkBack state, so we
      // pass undefined then: TalkBack keeps hearing "disabled" from below.)
      disabled={disabled && !onPressDisabled ? true : undefined}
      // Accessibility: screen readers announce "Save, button" (or "dimmed").
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      // Pressable can take a FUNCTION as its style. React Native calls it with
      // { pressed } every time the finger goes down or up, so the look can
      // change while the button is held. No animation library needed.
      style={({ pressed }) => [
        styles.base,
        size === 'lg' && styles.large,
        size === 'besideSave' && styles.besideSave,
        { paddingTop: PADDING_BY_SIZE[size] }, // paddingBottom changes when pressed, below
        {
          backgroundColor: colors[variantColors.bg],
          borderColor: colors[variantColors.shadow],
          // Outline buttons need a thin border all round to show their edge
          // on a white card; solid buttons only need the bottom one.
          borderWidth: variant === 'outline' ? 2 : 0,
        },
        // Border, padding and position while held (see chunkyPressStyle).
        chunkyPressStyle(pressed && !disabled, PADDING_BY_SIZE[size]),
        disabled && styles.disabled,
        style, // parent's styles go last so they can override layout
      ]}>
      {/* Only render the icon if one was passed in. */}
      {icon ? <SymbolView name={icon} tintColor={colors[textColor]} size={26} /> : null}
      <AppText
        weight={size === 'lg' ? 'black' : 'extraBold'}
        color={textColor}
        style={[styles.label, size === 'lg' && styles.labelLarge, size === 'besideSave' && styles.labelSmall]}>
        {label}
      </AppText>
    </Pressable>
  );
}

// StyleSheet.create makes the static styles once, outside the component, so
// they aren't rebuilt on every render.
const styles = StyleSheet.create({
  base: {
    minHeight: touchTarget, // accessibility: at least 44dp tall
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  large: {
    minHeight: BIG_HEIGHT,
    borderRadius: radii.lg,
  },
  besideSave: {
    minHeight: BIG_HEIGHT,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.sm,
  },
  label: {
    ...typeScale.body,
    textAlign: 'center', // long labels wrap onto a new line, centred
  },
  labelLarge: {
    ...typeScale.body,
    letterSpacing: 1,
  },
  labelSmall: {
    ...typeScale.small,
  },
  disabled: {
    opacity: 0.5,
  },
});
