// =============================================================================
// components/SegmentedSwitch.tsx: two or more views in one pill (Week | Month)
// =============================================================================
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { makeStyles } from '@/hooks/useTheme';
import { edge, radii, spacing, touchTarget } from '@/theme';

type SegmentedSwitchProps<T extends string> = {
  options: readonly { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
  /** As wide as the screen, shared equally (Insights). Otherwise as wide as its words (History). */
  wide?: boolean;
};

export function SegmentedSwitch<T extends string>({ options, value, onChange, wide = false }: SegmentedSwitchProps<T>) {
  const styles = useStyles();
  return (
    <View style={styles.pill} accessibilityRole="radiogroup">
      {options.map(({ key, label }) => {
        const selected = key === value;
        return (
          <Pressable
            key={key}
            onPress={() => onChange(key)}
            accessibilityRole="radio"
            accessibilityLabel={label}
            accessibilityState={{ checked: selected }}
            style={({ pressed }) => [styles.side, wide && styles.wide, pressed && styles.pressed, selected && styles.active]}>
            <AppText weight="extraBold" variant="small" color={selected ? 'text' : 'muted'}>
              {label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  pill: {
    flexDirection: 'row',
    borderRadius: radii.pill,
    backgroundColor: colors.quiet,
  },
  side: {
    minHeight: touchTarget,
    borderWidth: edge.chip,
    borderColor: 'transparent', // always there, so nothing moves when it's picked
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wide: { flex: 1 },
  pressed: { backgroundColor: colors.track },
  active: { backgroundColor: colors.selected, borderColor: colors.selectedEdge },
}));
