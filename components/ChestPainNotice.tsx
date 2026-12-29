// =============================================================================
// components/ChestPainNotice.tsx: the chest-pain safety line (FR-03 Scenario 4)
// -----------------------------------------------------------------------------
// CLAUDE.md: the heartburn screen ALWAYS shows it. Log heartburn pins it in
// the footer (above the buttons), so it's on screen on every phone size
// without scrolling, in every state (new, edit, loading, errors).
// A brick warning icon and plain ink text; no sound, no animation, and it
// can't be dismissed.
// =============================================================================

import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { CHEST_PAIN_WARNING } from '@/lib/reflux';
import { colors, spacing, typeScale } from '@/theme';

export function ChestPainNotice() {
  return (
    // accessible: TalkBack reads it as one sentence.
    <View style={styles.row} accessible accessibilityLabel={CHEST_PAIN_WARNING} testID="chest-pain-notice">
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" aria-hidden>
        <Circle cx={12} cy={12} r={10} stroke={colors.brick} strokeWidth={2.4} />
        <Path d="M12 7v6M12 16.5v.5" stroke={colors.brick} strokeWidth={2.6} strokeLinecap="round" />
      </Svg>
      <AppText style={styles.text}>{CHEST_PAIN_WARNING}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  // Body size, not small: it's the one safety line this screen must always
  // show, so it must never be the hardest text to read (stage review).
  text: { flex: 1, ...typeScale.body },
});
