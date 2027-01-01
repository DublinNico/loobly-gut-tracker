// =============================================================================
// components/BristolOption.tsx: one tappable Bristol type row on Log stool
// -----------------------------------------------------------------------------
//   [picture]  Smooth and soft            (Healthy)
// The 7 rows act as ONE radio group: picking one un-picks the others, and
// TalkBack reads "Type 4: Smooth and soft, Healthy, radio button, selected".
// =============================================================================

import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { BristolIcon } from '@/components/BristolIcon';
import { choiceStyle } from '@/components/choiceStyle';
import { ZoneLabel } from '@/components/ZoneLabel';
import { useTheme } from '@/hooks/useTheme';
import { bristolInfo, ZONE_LABEL, ZONE_TONE } from '@/lib/bristol';
import type { BristolType } from '@/lib/stool';
import { radii, rowHeight, spacing } from '@/theme';

type BristolOptionProps = {
  type: BristolType;
  selected: boolean;
  /** Called with this row's type when tapped. */
  onSelect: (type: BristolType) => void;
};

export function BristolOption({ type, selected, onSelect }: BristolOptionProps) {
  const { colors } = useTheme();
  const { label, zone } = bristolInfo(type);
  return (
    <Pressable
      onPress={() => onSelect(type)}
      accessibilityRole="radio"
      accessibilityLabel={`Type ${type}: ${label}, ${ZONE_LABEL[zone]}`}
      accessibilityState={{ checked: selected }}
      style={({ pressed }) => [
        styles.row,
        choiceStyle(colors, selected, { paddingHorizontal: spacing.md - spacing.xxs, paddingVertical: spacing.sm }),
        pressed && !selected && { backgroundColor: colors.roundButton },
      ]}>
      <BristolIcon type={type} selected={selected} />
      <AppText weight="extraBold" style={styles.name}>
        {label}
      </AppText>
      <ZoneLabel label={ZONE_LABEL[zone]} tone={ZONE_TONE[zone]} onSelected={selected} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: rowHeight,
    flexDirection: 'row',
    flexWrap: 'wrap', // a very large font puts the label under the name
    alignItems: 'center',
    columnGap: spacing.gap,
    rowGap: spacing.xs,
    borderRadius: radii.row,
  },
  name: { flexGrow: 1, flexShrink: 1, flexBasis: 90 },
});
