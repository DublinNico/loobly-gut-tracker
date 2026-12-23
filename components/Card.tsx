// =============================================================================
// components/Card.tsx — a white rounded box for grouped content
// -----------------------------------------------------------------------------
// Example: the "Daily goals" box on Today holds four goals with their bars.
//
// Design principles: use a card only for content that belongs together
// ("law of common region") or for something you can tap. Don't wrap every
// heading or single line in a card; that's a common "AI slop" look.
//
// If you pass `onPress`, the card becomes a button (e.g. a timeline entry you
// tap to edit). Without it, it's a plain View that screen readers skip over.
// =============================================================================

import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radii, spacing } from '@/theme';

type CardProps = {
  /** Whatever goes inside the card. */
  children: ReactNode;
  /** Optional: makes the whole card tappable. */
  onPress?: () => void;
  /** Screen-reader text for a tappable card (required in practice if onPress is set). */
  accessibilityLabel?: string;
  /** Extra styles from the parent, e.g. a different gap. */
  style?: StyleProp<ViewStyle>;
};

export function Card({ children, onPress, accessibilityLabel, style }: CardProps) {
  // Tappable version: a Pressable that slightly dims while held.
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [styles.card, pressed && styles.pressed, style]}>
        {children}
      </Pressable>
    );
  }

  // Plain version: just a styled View.
  return <View style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 2,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.sm, // small gaps between things inside the card
  },
  pressed: {
    backgroundColor: colors.bg, // gentle feedback while the finger is down
  },
});
