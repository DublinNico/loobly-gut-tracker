// =============================================================================
// components/MoodOption.tsx: the "How are you feeling?" faces and the stress
// numbers on the check-in screen (Stage 7b, FR-04)
// -----------------------------------------------------------------------------
//   MoodFace      just the drawing (also used on Today's timeline)
//   MoodOption    face + word, one of five in a pick-one row
//   StressOption  a number 1-5, one of five in a pick-one row
//
// Selected = mint tint and outline. The wireframe's stress row
// was red, but brick is for warnings only (CLAUDE.md), and stress isn't one.
// Each row is a radio group: TalkBack reads "Good, radio button, checked".
// =============================================================================

import { Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { choiceStyle } from '@/components/choiceStyle';
import { useTheme } from '@/hooks/useTheme';
import { MOOD_LABEL, stressLabel, type Mood, type Stress } from '@/lib/checkIn';
import { STACK_ABOVE_FONT_SCALE } from '@/lib/layout';
import { fixedColors, radii, spacing, touchTarget } from '@/theme';

/** Each face: mint when good, blue when low, grey between. The mouth tells them apart too. */
const FACE: Record<Mood, { color: keyof typeof fixedColors; mouth: string }> = {
  1: { color: 'blue', mouth: 'M13 29q7-6 14 0' },
  2: { color: 'blue', mouth: 'M13 28q7-3 14 0' },
  3: { color: 'faceNeutral', mouth: 'M13 26h14' },
  4: { color: 'mint', mouth: 'M13 25q7 5 14 0' },
  5: { color: 'mint', mouth: 'M12 24q8 9 16 0' },
};

/** One face. Decorative: the word beside it says the mood. */
export function MoodFace({ mood, size = 44 }: { mood: Mood; size?: number }) {
  const { color, mouth } = FACE[mood];
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <Circle cx={20} cy={20} r={18} fill={fixedColors[color]} />
      <Circle cx={14} cy={16} r={2.5} fill={fixedColors.gusInk} />
      <Circle cx={26} cy={16} r={2.5} fill={fixedColors.gusInk} />
      <Path d={mouth} fill="none" stroke={fixedColors.gusInk} strokeWidth={2.8} strokeLinecap="round" />
    </Svg>
  );
}

type MoodOptionProps = { mood: Mood; selected: boolean; onSelect: (mood: Mood) => void };

export function MoodOption({ mood, selected, onSelect }: MoodOptionProps) {
  // Large text: three faces on the first line and two below, so words like
  // "Awful" are never broken in the middle.
  const { fontScale } = useWindowDimensions();
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => onSelect(mood)}
      accessibilityRole="radio"
      accessibilityLabel={MOOD_LABEL[mood]}
      accessibilityState={{ checked: selected }}
      style={[
        styles.option,
        styles.mood,
        { flexBasis: fontScale > STACK_ABOVE_FONT_SCALE ? '30%' : 0 },
        choiceStyle(colors, selected, { paddingVertical: spacing.gap }),
      ]}>
      <MoodFace mood={mood} />
      <AppText weight="extraBold" variant="small">
        {MOOD_LABEL[mood]}
      </AppText>
    </Pressable>
  );
}

type StressOptionProps = {
  stress: Stress;
  selected: boolean;
  /** The new answer: null when the picked one is tapped again (it's optional). */
  onChange: (stress: Stress | null) => void;
};

export function StressOption({ stress, selected, onChange }: StressOptionProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => onChange(selected ? null : stress)}
      accessibilityRole="radio"
      accessibilityLabel={stressLabel(stress)}
      accessibilityState={{ checked: selected }}
      style={[styles.option, styles.stress, choiceStyle(colors, selected)]}>
      <AppText weight="black">
        {stress}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', borderRadius: radii.chip },
  mood: { gap: spacing.xs },
  stress: { flexBasis: 0, minHeight: touchTarget + spacing.sm },
});
