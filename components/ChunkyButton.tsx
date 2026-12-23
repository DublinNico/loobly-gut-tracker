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
import {
  buttonVariants,
  chunky,
  colors,
  radii,
  spacing,
  touchTarget,
  type ButtonVariant,
} from '@/theme';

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
  /** 'lg' for big screen actions (SAVE), 'md' for everything else. */
  size?: 'md' | 'lg';
  /** A disabled button is faded and can't be pressed. */
  disabled?: boolean;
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
  accessibilityLabel,
  style,
}: ChunkyButtonProps) {
  // Look up this variant's three colours (face, bottom border, text).
  const variantColors = buttonVariants[variant];
  const textColor = variantColors.text;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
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
        {
          backgroundColor: colors[variantColors.bg],
          borderColor: colors[variantColors.shadow],
          // Outline buttons need a thin border all round to show their edge
          // on a white card; solid buttons only need the bottom one.
          borderWidth: variant === 'outline' ? 2 : 0,
          // Pressed: thinner bottom border + moved down. The two numbers add
          // up to the same total (2 + 3 = 5), so the layout doesn't jump.
          borderBottomWidth: pressed ? chunky.borderBottomPressed : chunky.borderBottom,
          transform: [{ translateY: pressed ? chunky.pressShift : 0 }],
        },
        disabled && styles.disabled,
        style, // parent's styles go last so they can override layout
      ]}>
      {/* Only render the icon if one was passed in. */}
      {icon ? <SymbolView name={icon} tintColor={colors[textColor]} size={26} /> : null}
      <AppText
        weight={size === 'lg' ? 'black' : 'extraBold'}
        color={textColor}
        style={[styles.label, size === 'lg' && styles.labelLarge]}>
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
    paddingVertical: spacing.sm + spacing.xs, // 12
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  large: {
    minHeight: 60,
    borderRadius: radii.lg,
  },
  label: {
    fontSize: 17,
    textAlign: 'center', // long labels wrap onto a new line, centred
  },
  labelLarge: {
    fontSize: 20,
    letterSpacing: 1,
  },
  disabled: {
    opacity: 0.5,
  },
});
