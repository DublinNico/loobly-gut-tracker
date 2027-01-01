// =============================================================================
// components/ChestPainNotice.tsx: the chest-pain safety line (FR-03 Scenario 4)
// -----------------------------------------------------------------------------
// CLAUDE.md: the heartburn screen ALWAYS shows it. Log heartburn puts it last,
// at the bottom of the form (or under the message when there's no form: edit
// loading, failed or gone), so every state has it. Small text (decided
// 2026-12-30: it dominated the screen), still ink on white for contrast.
// A brick warning icon and plain ink text; no sound, no animation, and it
// can't be dismissed.
// =============================================================================

import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { CHEST_PAIN_WARNING } from '@/lib/reflux';
import { useTheme } from '@/hooks/useTheme';
import { spacing } from '@/theme';

export function ChestPainNotice() {
  const { colors } = useTheme();
  return (
    // accessible: TalkBack reads it as one sentence.
    <View style={styles.row} accessible accessibilityLabel={CHEST_PAIN_WARNING} testID="chest-pain-notice">
      <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" aria-hidden style={styles.icon}>
        <Circle cx={12} cy={12} r={10} stroke={colors.brick} strokeWidth={2.4} />
        <Path d="M12 7v6M12 16.5v.5" stroke={colors.brick} strokeWidth={2.6} strokeLinecap="round" />
      </Svg>
      <AppText variant="small" style={styles.text}>{CHEST_PAIN_WARNING}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  // Small size (your choice, 2026-12-30), but ink, not muted, so it stays easy to read.
  text: { flex: 1 },
  icon: { marginTop: spacing.xxs }, // lines the icon up with the first line of small text
});
