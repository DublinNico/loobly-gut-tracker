// =============================================================================
// components/Chip.tsx: a choice the user can switch on and off
// -----------------------------------------------------------------------------
// Chips vs buttons: a chip is a CHOICE, a button is an ACTION, so they look
// different. A chip has an outline and slightly round corners; picked, it gets a
// tint and a strong outline. A button is a solid pill.
//
// The chip doesn't remember whether it's picked. The screen that uses it owns
// that and passes `selected` in, so it always knows what to save.
// =============================================================================

import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { choiceStyle } from '@/components/choiceStyle';
import { useTheme } from '@/hooks/useTheme';
import { radii, spacing, touchTarget } from '@/theme';

type ChipProps = {
  label: string;
  /** What TalkBack reads, when the label alone isn't enough ("8" -> "8 glasses"). */
  accessibilityLabel?: string;
  selected: boolean;
  /** Called with the NEW value when tapped: true = switch on, false = off. */
  onToggle: (next: boolean) => void;
  /** Blood and Black only: picked in the warning colour. */
  warning?: boolean;
  /** 'radio' when only one chip in the group can be on (e.g. meal type). */
  role?: 'checkbox' | 'radio';
  /** Less side padding, for a chip in a grid (ChipGrid). */
  dense?: boolean;
};

export function Chip({ label, accessibilityLabel = label, selected, onToggle, warning = false, role = 'checkbox', dense = false }: ChipProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => onToggle(!selected)}
      // TalkBack: "Straining, checkbox, checked" (or "radio button" in a pick-one group).
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: selected }}
      style={({ pressed }) => [
        styles.base,
        dense && styles.dense,
        choiceStyle(colors, selected, { warning }),
        pressed && !selected && { backgroundColor: colors.quiet },
      ]}>
      <AppText weight="extraBold" variant="small" color={selected && warning ? 'brickText' : 'text'} style={styles.label}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dense: { paddingHorizontal: spacing.sm },
  label: { textAlign: 'center' },
});
