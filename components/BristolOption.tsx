// =============================================================================
// components/BristolOption.tsx: one tappable Bristol type row on Log stool
// -----------------------------------------------------------------------------
// Line 1: "Type 4: Smooth and soft" (bold). Line 2: the zone ("Healthy") in
// the zone's colour. Selected = the zone's pale tint and border.
// The 7 rows act as ONE radio group: picking one un-picks the others, and
// TalkBack reads "Type 4: Smooth and soft, Healthy, radio button, selected".
// =============================================================================

import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BristolIcon } from '@/components/BristolIcon';
import { bristolInfo, ZONE_LABEL, ZONE_STYLE } from '@/lib/bristol';
import type { BristolType } from '@/lib/stool';
import { colors, radii, spacing, tones, typeScale } from '@/theme';

type BristolOptionProps = {
  type: BristolType;
  /** Is this the picked type? */
  selected: boolean;
  /** Called with this row's type when tapped. */
  onSelect: (type: BristolType) => void;
};

export function BristolOption({ type, selected, onSelect }: BristolOptionProps) {
  const { label, zone } = bristolInfo(type);
  const tone = tones[ZONE_STYLE[zone].tone]; // zone colours live in lib/bristol.ts
  const title = `Type ${type}: ${label}`;

  return (
    <Pressable
      onPress={() => onSelect(type)}
      accessibilityRole="radio"
      accessibilityLabel={`${title}, ${ZONE_LABEL[zone]}`}
      accessibilityState={{ checked: selected }}
      style={[
        styles.row,
        selected ? { backgroundColor: colors[tone.tint], borderColor: colors[tone.border] } : styles.unselected,
      ]}>
      <BristolIcon type={type} />
      <View style={styles.text}>
        <AppText weight="black" style={styles.title}>
          {title}
        </AppText>
        <AppText weight="bold" color={tone.text} style={styles.zone}>
          {ZONE_LABEL[zone]}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 54, // comfortably above the 44dp touch target
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.md,
    borderWidth: 2,
    borderBottomWidth: 4,
  },
  unselected: { backgroundColor: colors.card, borderColor: colors.border },
  text: { flex: 1 },
  title: { ...typeScale.body },
  zone: { ...typeScale.small },
});
