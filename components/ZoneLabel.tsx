// =============================================================================
// components/ZoneLabel.tsx: a small coloured label, e.g. "Healthy"
// -----------------------------------------------------------------------------
// On a picked row the healthy label turns white, or it would vanish into the
// row's own mint tint.
// =============================================================================
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/hooks/useTheme';
import { radii, spacing, toneLabels, type Tone } from '@/theme';

export function ZoneLabel({ label, tone, onSelected = false }: { label: string; tone: Tone; onSelected?: boolean }) {
  const { colors } = useTheme();
  const { background, text } = toneLabels[tone];
  return (
    <View style={[styles.label, { backgroundColor: colors[onSelected && tone === 'mint' ? 'white' : background] }]}>
      <AppText weight="extraBold" variant="label" color={text}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { borderRadius: radii.pill, paddingHorizontal: spacing.sm + spacing.xxs, paddingVertical: spacing.xs + spacing.xxs - 1 },
});
