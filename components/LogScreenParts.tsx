// =============================================================================
// components/LogScreenParts.tsx: what every log screen has in common
// -----------------------------------------------------------------------------
//   LogHeader   the question on the left, a round X on the right   <- pinned
//   Section     a heading with its rows or chips under it
//   LogFooter   an error (if any) and the big buttons              <- pinned
//
// The header and footer sit OUTSIDE the ScrollView, so X and Save are always on
// screen. Two buttons stand side by side; above a large font size they stack.
// =============================================================================
import { Children, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';

import { AppText } from '@/components/AppText';
import { RoundButton } from '@/components/RoundButton';
import { STACK_ABOVE_FONT_SCALE } from '@/lib/layout';
import { screenEdge, spacing } from '@/theme';

/** Styles shared by every screen's scrolling part. */
export const logContent = {
  paddingHorizontal: screenEdge,
  paddingTop: spacing.sm,
  paddingBottom: spacing.lg,
  gap: spacing.lg,
} as const;

export function LogHeader({ title, onClose, closeLabel = 'Close without saving' }: { title: string; onClose: () => void; closeLabel?: string }) {
  return (
    <View style={styles.header}>
      <AppText weight="black" variant="question" accessibilityRole="header" style={styles.title}>
        {title}
      </AppText>
      <RoundButton icon="close" label={closeLabel} onPress={onClose} />
    </View>
  );
}

/** A group: small gaps inside it, a big gap before the next one. */
export function Section({
  title,
  aside,
  onLayout,
  children,
}: {
  title?: string;
  /** Shown at the end of the heading's line, e.g. the picked severity. */
  aside?: ReactNode;
  onLayout?: (e: LayoutChangeEvent) => void;
  children: ReactNode;
}) {
  return (
    <View style={styles.section} onLayout={onLayout}>
      {title ? (
        <View style={styles.heading}>
          <AppText weight="extraBold" variant="heading" accessibilityRole="header">
            {title}
          </AppText>
          {aside}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** `below` = a quiet link under the buttons (Undo, Delete). */
export function LogFooter({ error, children, below }: { error?: string | null; children: ReactNode; below?: ReactNode }) {
  const stacked = useWindowDimensions().fontScale > STACK_ABOVE_FONT_SCALE;
  return (
    <View style={styles.footer}>
      {error ? (
        <AppText color="brickText" accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </AppText>
      ) : null}
      <View style={stacked ? styles.stack : styles.row}>
        {Children.map(children, (button) => (button ? <View style={stacked ? undefined : styles.share}>{button}</View> : null))}
      </View>
      {below}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gap,
    paddingHorizontal: screenEdge,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  title: { flex: 1 },
  section: { gap: spacing.sm },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: spacing.sm },
  footer: { gap: spacing.sm, paddingHorizontal: screenEdge, paddingTop: spacing.gap, paddingBottom: spacing.md },
  row: { flexDirection: 'row', gap: spacing.sm },
  stack: { flexDirection: 'column', gap: spacing.sm },
  share: { flex: 1 },
  error: { textAlign: 'center' },
});
