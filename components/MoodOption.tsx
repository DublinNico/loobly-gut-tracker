// =============================================================================
// components/MoodOption.tsx: the faces and the stress numbers on the check-in
// screen (Stage 7b, FR-04)
// -----------------------------------------------------------------------------
//   MoodFace      just the drawing (also in a day's log)
//   MoodOption    a face tile with its word, one of five
//   StressOption  a number 1-5; every level up to the picked one is filled yellow
//
// Each row is a radio group: TalkBack reads "Good, radio button, checked".
// =============================================================================

import { Pressable, StyleSheet } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { PictureTile } from '@/components/PictureTile';
import { useLanguage } from '@/hooks/useLanguage';
import { useTheme } from '@/hooks/useTheme';
import { moodLabel, stressLabel, type Mood, type Stress } from '@/lib/checkIn';
import { edge, fixedColors, radii, touchTarget } from '@/theme';

/** Each face: a colour and a mouth of its own, so it never depends on the colour. */
const FACE: Record<Mood, { color: keyof typeof fixedColors; mouth: string; open?: boolean }> = {
  1: { color: 'dayHard', mouth: 'M12 29q8-8 16 0' },
  2: { color: 'meals', mouth: 'M13 28q7-4 14 0' },
  3: { color: 'yellow', mouth: 'M13 26h14' },
  4: { color: 'healthy', mouth: 'M12 24q8 8 16 0' },
  5: { color: 'healthy', mouth: 'M11.5 22.5h17a8.5 8.5 0 0 1-17 0z', open: true },
};

/** One face. Decorative: the word beside it says the mood. */
export function MoodFace({ mood, size = 42 }: { mood: Mood; size?: number }) {
  const { color, mouth, open } = FACE[mood];
  const ink = fixedColors.onColour;
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <Circle cx={20} cy={20} r={20} fill={fixedColors[color]} />
      <Circle cx={13.5} cy={16} r={2.6} fill={ink} />
      <Circle cx={26.5} cy={16} r={2.6} fill={ink} />
      <Path d={mouth} fill={open ? ink : 'none'} stroke={ink} strokeWidth={open ? 1 : 2.6} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

type MoodOptionProps = { mood: Mood; width: number; selected: boolean; onSelect: (mood: Mood) => void };

export function MoodOption({ mood, width, selected, onSelect }: MoodOptionProps) {
  const { t } = useLanguage();
  return (
    <PictureTile
      width={width}
      height={60}
      caption={moodLabel(t, mood)}
      accessibilityLabel={moodLabel(t, mood)}
      selected={selected}
      onSelect={() => onSelect(mood)}>
      <MoodFace mood={mood} />
    </PictureTile>
  );
}

type StressOptionProps = {
  stress: Stress;
  /** The picked level, or null. Every level up to it is filled. */
  picked: Stress | null;
  /** The new answer: null when the picked one is tapped again (it's optional). */
  onChange: (stress: Stress | null) => void;
};

export function StressOption({ stress, picked, onChange }: StressOptionProps) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const selected = picked === stress;
  const filled = picked !== null && stress <= picked;
  return (
    <Pressable
      onPress={() => onChange(selected ? null : stress)}
      accessibilityRole="radio"
      accessibilityLabel={stressLabel(t, stress)}
      accessibilityState={{ checked: selected }}
      testID={`stress-${stress}-${filled ? 'filled' : 'empty'}`}
      style={[
        styles.stress,
        { backgroundColor: colors[filled ? 'yellow' : 'quiet'], borderColor: selected ? colors.text : 'transparent' },
      ]}>
      <AppText weight="black" color={filled ? 'onColour' : 'text'}>
        {stress}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The outline is always there, see-through until picked, so nothing moves.
  stress: {
    flex: 1,
    minHeight: touchTarget + 2 * edge.picked,
    borderWidth: edge.picked,
    borderRadius: radii.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
