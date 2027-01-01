// =============================================================================
// components/Card.tsx: a rounded box for grouped content
// -----------------------------------------------------------------------------
// Use a card only for content that belongs together, or for something you can
// tap. 'card' for the big ones (Daily goals), 'row' for entries in a list.
//
// If you pass `onPress`, the card becomes a button. Without it, it's a plain
// View that screen readers skip over.
// =============================================================================

import type { ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { makeStyles } from '@/hooks/useTheme';
import { edge, radii, spacing } from '@/theme';

type CardProps = {
  children: ReactNode;
  shape?: 'card' | 'row';
  /** Optional: makes the whole card tappable. */
  onPress?: () => void;
  /** Screen-reader text for a tappable card (required in practice if onPress is set). */
  accessibilityLabel?: string;
  /** Extra styles from the parent, e.g. a different gap. */
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function Card({ children, shape = 'card', onPress, accessibilityLabel, style, testID }: CardProps) {
  const styles = useStyles();
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        testID={testID}
        style={({ pressed }) => [styles.box, styles[shape], pressed && styles.pressed, style]}>
        {children}
      </Pressable>
    );
  }
  return (
    <View style={[styles.box, styles[shape], style]} testID={testID}>
      {children}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  box: { backgroundColor: colors.card, borderColor: colors.cardEdge, borderWidth: edge.card, gap: spacing.sm },
  card: { borderRadius: radii.card, padding: spacing.lg - spacing.xs },
  row: { borderRadius: radii.row, padding: spacing.md },
  pressed: { backgroundColor: colors.roundButton },
}));
