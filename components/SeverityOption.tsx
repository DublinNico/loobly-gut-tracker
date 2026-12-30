// =============================================================================
// components/SeverityOption.tsx: one of the five "How bad?" buttons on Log
// heartburn (Stage 6, FR-03)
// -----------------------------------------------------------------------------
// A flame and the number. Flames up to the picked one are mustard (the
// heartburn colour); the rest are pale, so the row reads like a scale.
// Selected = mustard tint and border. The five act as ONE radio group, and
// TalkBack reads "3, Uncomfortable, radio button, selected".
// =============================================================================

import { Pressable, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { SEVERITY_LABEL, type EpisodeSeverity } from '@/lib/reflux';
import { colors, radii, spacing, touchTarget, typeScale } from '@/theme';

type SeverityOptionProps = {
  severity: EpisodeSeverity;
  /** Is this the picked severity? */
  selected: boolean;
  /** True if this flame is at or below the picked severity, so it is lit. */
  lit: boolean;
  onSelect: (severity: EpisodeSeverity) => void;
};

export function SeverityOption({ severity, selected, lit, onSelect }: SeverityOptionProps) {
  return (
    <Pressable
      onPress={() => onSelect(severity)}
      accessibilityRole="radio"
      accessibilityLabel={`${severity}, ${SEVERITY_LABEL[severity]}`}
      accessibilityState={{ checked: selected }}
      style={[styles.option, selected ? styles.selected : styles.unselected]}>
      <Flame color={lit ? colors.mustard : colors.border} />
      <AppText weight="black" style={styles.number}>
        {severity}
      </AppText>
    </Pressable>
  );
}

/** A simple flame, readable at 24px (CLAUDE.md). Decorative. */
export function Flame({ color, size = 24 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <Path d="M12 2c1 4 6 6.5 6 12a6 6 0 0 1-12 0c0-3 1.6-5 3-6 .2 2 1 3 2 3.5C11 8.5 10.6 5 12 2z" fill={color} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  option: {
    flex: 1,
    minHeight: touchTarget + spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderRadius: radii.md,
    borderWidth: 2,
    borderBottomWidth: 4,
  },
  unselected: { backgroundColor: colors.card, borderColor: colors.border },
  selected: { backgroundColor: colors.mustardTint, borderColor: colors.mustard },
  number: { ...typeScale.body },
});
