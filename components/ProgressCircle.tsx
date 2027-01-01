// =============================================================================
// components/ProgressCircle.tsx: one of Today's round buttons
// -----------------------------------------------------------------------------
//    ( icon )     a coloured middle, and a ring that fills up to the goal
//     Meals
//     2 of 3
// The whole thing is the button. Water's uses the same circle but logs straight
// away (QuickLogButton), and has its amount as a button of its own.
// =============================================================================
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { LogIcon, type LogIconName } from '@/components/LogIcon';
import { useTheme } from '@/hooks/useTheme';
import { circleWords } from '@/lib/layout';
import { radii, screenEdge, spacing, type ColorName } from '@/theme';

const SIZE = 80;
const RING = 4;
/** Between the ring and the coloured middle. */
const GAP = 4;

type CircleFaceProps = {
  icon: LogIconName;
  /** The middle: the colour of this kind of log. */
  color: ColorName;
  /** How much of the ring is filled, 0 to 1. */
  part: number;
  pressed?: boolean;
  iconTestID?: string;
};

/** The circle alone. Decorative: the button around it says the same in words. */
export function CircleFace({ icon, color, part, pressed = false, iconTestID }: CircleFaceProps) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const size = Math.min(SIZE, Math.floor((width - 2 * screenEdge) / 4) - spacing.xs); // four side by side, also on a small phone
  const middle = size - 2 * (RING + GAP);
  const r = (size - RING) / 2;
  const around = 2 * Math.PI * r;
  return (
    <View style={[styles.face, { width: size, height: size }]} aria-hidden>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill} testID="ring">
        <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colors.track} strokeWidth={RING} />
        {part > 0 ? (
          <Circle
            testID="ring-part"
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={colors.text}
            strokeWidth={RING}
            strokeLinecap={part < 1 ? 'round' : 'butt'}
            strokeDasharray={`${around * part} ${around}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`} // starts at the top
          />
        ) : null}
      </Svg>
      <View style={[styles.middle, { width: middle, height: middle, backgroundColor: colors[color] }, pressed && styles.pressed]}>
        <View testID={iconTestID}>
          <LogIcon icon={icon} size={28} color="onColour" />
        </View>
      </View>
    </View>
  );
}

/** The size of the words under every circle, so they always fit (lib/layout.ts). */
function useWordSize() {
  const { width, fontScale } = useWindowDimensions();
  return circleWords(width, fontScale).variant;
}

/** The name under a circle. */
export function CircleName({ name }: { name: string }) {
  const variant = useWordSize();
  return (
    <AppText weight="black" variant={variant} style={styles.center}>
      {name}
    </AppText>
  );
}

/** What's under the name, e.g. "2 of 3". */
export function CircleValue({ value, underlined = false }: { value: string; underlined?: boolean }) {
  const variant = useWordSize();
  return (
    <AppText variant={variant} color="muted" style={[styles.center, underlined && styles.underlined]}>
      {value}
    </AppText>
  );
}

type ProgressCircleProps = Omit<CircleFaceProps, 'pressed' | 'iconTestID'> & {
  name: string;
  value: string;
  /** What TalkBack reads, e.g. "Log a meal, 2 of 3". */
  accessibilityLabel: string;
  onPress: () => void;
};

export function ProgressCircle({ name, value, accessibilityLabel, onPress, ...face }: ProgressCircleProps) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} style={styles.button}>
      {({ pressed }) => (
        <>
          <CircleFace {...face} pressed={pressed} />
          <View style={styles.words}>
            <CircleName name={name} />
            <CircleValue value={value} />
          </View>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  face: { alignItems: 'center', justifyContent: 'center' },
  middle: { borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  button: { alignItems: 'center', gap: spacing.sm },
  words: { alignItems: 'center' },
  center: { textAlign: 'center' },
  underlined: { textDecorationLine: 'underline' },
});
