// =============================================================================
// components/MoodOption.tsx: the "How are you feeling?" faces and the stress
// numbers on the check-in screen (Stage 7b, FR-04)
// -----------------------------------------------------------------------------
//   MoodFace      just the drawing (also used on Today's timeline)
//   MoodOption    face + word, one of five in a pick-one row
//   StressOption  a number 1-5, one of five in a pick-one row
//
// Selected = berry tint and border (berry = mood). The wireframe's stress row
// was red, but brick is for warnings only (CLAUDE.md), and stress isn't one.
// Each row is a radio group: TalkBack reads "Good, radio button, checked".
// =============================================================================

import { Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { MOOD_LABEL, stressLabel, type Mood, type Stress } from '@/lib/checkIn';
import { colors, radii, spacing, touchTarget, type ColorName } from '@/theme';

/** Each face's colour and mouth, copied from assets/svg/mood/*.svg. */
const FACE: Record<Mood, { color: ColorName; mouth: string }> = {
  1: { color: 'moodAwful', mouth: 'M13 29q7-6 14 0' },
  2: { color: 'moodMeh', mouth: 'M13 28q7-3 14 0' },
  3: { color: 'moodOkay', mouth: 'M13 26h14' },
  4: { color: 'moodGood', mouth: 'M13 25q7 5 14 0' },
  5: { color: 'oliveLight', mouth: 'M12 24q8 9 16 0' },
};

/** Above this font size setting, five words no longer fit side by side. */
const LARGE_TEXT = 1.3;

/** One face. Decorative: the word beside it says the mood. */
export function MoodFace({ mood, size = 44 }: { mood: Mood; size?: number }) {
  const { color, mouth } = FACE[mood];
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <Circle cx={20} cy={20} r={18} fill={colors[color]} />
      <Circle cx={14} cy={16} r={2.5} fill={colors.ink} />
      <Circle cx={26} cy={16} r={2.5} fill={colors.ink} />
      <Path d={mouth} fill="none" stroke={colors.ink} strokeWidth={2.8} strokeLinecap="round" />
    </Svg>
  );
}

type MoodOptionProps = { mood: Mood; selected: boolean; onSelect: (mood: Mood) => void };

export function MoodOption({ mood, selected, onSelect }: MoodOptionProps) {
  // Large text: three faces on the first line and two below, so words like
  // "Awful" are never broken in the middle.
  const { fontScale } = useWindowDimensions();
  return (
    <Pressable
      onPress={() => onSelect(mood)}
      accessibilityRole="radio"
      accessibilityLabel={MOOD_LABEL[mood]}
      accessibilityState={{ checked: selected }}
      style={[
        styles.option,
        styles.mood,
        { flexBasis: fontScale > LARGE_TEXT ? '30%' : 0 },
        selected ? styles.selected : styles.unselected,
      ]}>
      <MoodFace mood={mood} />
      <AppText weight="extraBold" variant="small" color={selected ? 'berryText' : 'ink'}>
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
  return (
    <Pressable
      onPress={() => onChange(selected ? null : stress)}
      accessibilityRole="radio"
      accessibilityLabel={stressLabel(stress)}
      accessibilityState={{ checked: selected }}
      style={[styles.option, styles.stress, selected ? styles.selected : styles.unselected]}>
      <AppText weight="black" color={selected ? 'berryText' : 'ink'}>
        {stress}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    borderWidth: 2,
    borderBottomWidth: 4,
  },
  mood: { gap: spacing.xs, paddingVertical: spacing.sm },
  stress: { flexBasis: 0, minHeight: touchTarget + spacing.xs },
  unselected: { backgroundColor: colors.card, borderColor: colors.border },
  selected: { backgroundColor: colors.berryTint, borderColor: colors.berry },
});
