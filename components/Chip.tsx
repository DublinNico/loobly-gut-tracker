// =============================================================================
// components/Chip.tsx — a choice the user can switch on and off
// -----------------------------------------------------------------------------
// Used later for symptoms (Urgent, Straining…), food tags and reflux triggers.
//
// Chips vs buttons (design principle "law of similarity"): a chip is a CHOICE,
// a button is an ACTION, so they must look different:
//   - chips are white with a thin border (no solid colour) and smaller text
//   - when selected, a chip turns its tone's pale tint with a coloured border
//   - chips don't press down like ChunkyButton
//
// The chip doesn't remember whether it's selected. The screen that uses it
// owns that state and passes `selected` in ("controlled component"). That way
// the screen always knows which chips are on, e.g. to save them.
// =============================================================================

import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { colors, radii, spacing, tones, touchTarget, typeScale, type Tone } from '@/theme';

type ChipProps = {
  /** Text on the chip. */
  label: string;
  /** Is this chip currently switched on? */
  selected: boolean;
  /** Called with the NEW value when tapped: true = switch on, false = off. */
  onToggle: (next: boolean) => void;
  /** Colour family used when selected. Defaults to olive. */
  tone?: Tone;
  /** 'radio' when only one chip in the group can be on (e.g. meal type). */
  role?: 'checkbox' | 'radio';
};

export function Chip({ label, selected, onToggle, tone = 'olive', role = 'checkbox' }: ChipProps) {
  const toneColors = tones[tone];

  return (
    <Pressable
      // Tapping flips the value: on -> off, off -> on.
      onPress={() => onToggle(!selected)}
      // Accessibility: a chip behaves like a checkbox, so screen readers say
      // "Straining, checkbox, checked" or "not checked" (or "radio button"
      // in a pick-one group).
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      style={[
        styles.base,
        selected
          ? {
              backgroundColor: colors[toneColors.tint],
              borderColor: colors[toneColors.border],
            }
          : styles.unselected,
      ]}>
      <AppText color={selected ? toneColors.text : 'ink'} style={styles.label}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: touchTarget, // accessibility: at least 44dp tall
    borderRadius: radii.sm,
    borderWidth: 2,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    alignSelf: 'flex-start', // as wide as its text, not the whole row
  },
  unselected: {
    backgroundColor: colors.card,
    borderColor: colors.border,
  },
  label: {
    ...typeScale.small,
  },
});
