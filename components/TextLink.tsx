// =============================================================================
// components/TextLink.tsx: an underlined action, e.g. "Nothing passed" under Save
// -----------------------------------------------------------------------------
// The second action on a screen or in a pop-up, so the one solid button stands
// out. It looks like text but is a real button: at least 44dp high, and TalkBack
// says "button".
//   <TextLink label="No heartburn" onPress={...} />
//   <TextLink lead="Logged by mistake?" label="Undo" onPress={...} />
//   <TextLink label="Edit" size="sm" onPress={...} />          // inside a list
// =============================================================================
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/AppText';
import { spacing, touchTarget } from '@/theme';

type TextLinkProps = {
  /** The underlined words. */
  label: string;
  /** Plain words before them, part of the same button. */
  lead?: string;
  onPress: () => void;
  size?: 'lg' | 'sm';
  disabled?: boolean;
  /** What a tap does while it's disabled, e.g. jump to what's missing. onPress never runs. */
  onPressDisabled?: () => void;
  /** Screen-reader text, if it should differ from the words shown. */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

export function TextLink({ label, lead, onPress, size = 'lg', disabled = false, onPressDisabled, accessibilityLabel, style }: TextLinkProps) {
  const text = { weight: size === 'lg' ? 'black' : 'extraBold', variant: size === 'lg' ? 'link' : 'small' } as const;
  return (
    <Pressable
      onPress={disabled ? onPressDisabled : onPress}
      // Like PillButton: undefined keeps TalkBack saying "disabled" while a tap still works.
      disabled={disabled && !onPressDisabled ? true : undefined}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (lead ? `${lead} ${label}` : label)}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.link, (pressed || disabled) && styles.faded, style]}>
      <AppText variant={text.variant} style={styles.words}>
        {lead ? `${lead} ` : ''}
        <AppText {...text} style={styles.underlined}>
          {label}
        </AppText>
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: touchTarget, minWidth: touchTarget, paddingHorizontal: spacing.sm, alignItems: 'center', justifyContent: 'center' },
  words: { textAlign: 'center' },
  underlined: { textDecorationLine: 'underline' },
  faded: { opacity: 0.6 },
});
