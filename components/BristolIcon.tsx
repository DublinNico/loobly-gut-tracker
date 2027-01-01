// =============================================================================
// components/BristolIcon.tsx: the little drawing for each Bristol type
// -----------------------------------------------------------------------------
// Brown shapes in a pale box (docs/REDESIGN.md, Log stool image). The drawing
// is the same in both modes; only the box changes.
// DECORATIVE: hidden from screen readers, because the row's text already says
// "Type 4: Smooth and soft, Healthy".
// =============================================================================

import { View } from 'react-native';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

import { useTheme } from '@/hooks/useTheme';
import type { BristolType } from '@/lib/stool';
import { radii } from '@/theme';

/** The drawings' own size. */
const WIDTH = 80;
const HEIGHT = 50;

/** Circles as [x, y, radius]. */
const LUMPS: Partial<Record<BristolType, readonly [number, number, number][]>> = {
  1: [[22.5, 25, 5.8], [39, 18, 5.8], [39, 33.5, 4.8], [56.5, 27, 5.8]],
  2: [[24.5, 25, 7.5], [33, 23.5, 7.5], [32, 28.5, 6.8], [43, 28.5, 7], [45.5, 23.8, 7], [54, 26.5, 6.5]],
};
const MUSHY =
  'M15.5 30c0-3 3-4 4.5-6.5 1.5-2.5 4-1.5 6-3.5 2-1.5 4 .5 6.5-1 2.5-1.3 4 .8 6.5 .2 2.5-.8 4 1 6.5 .8 2.5 0 3 2.3 5.5 2.3 3 0 2.5 3 4 4.5 2 1.7 3 3.5 1.5 5.5-1.5 1.7-4 1-6.5 2-3 1-4.5-.5-7.5 .5-3 .8-4.5-.8-7.5-.3-3 .5-4.5-1-7.5-.8-3 .3-4.5-1-7-1.2-3 0-5-.3-5-2.5z';
const PUDDLE = 'M14 31c0-5 7-5 13-5 5 0 6-5 11.5-5s7 4 12 4c8 0 15 1 15 6 0 4.5-9 6.5-26 6.5S14 35.5 14 31z';

type BristolIconProps = {
  type: BristolType;
  /** Width in dp; height follows the drawing's 80:50 shape. */
  size?: number;
  /** On a picked row the box is white. */
  selected?: boolean;
};

export function BristolIcon({ type, size = WIDTH, selected = false }: BristolIconProps) {
  const { colors } = useTheme();
  const brown = colors.stool;
  return (
    // aria-hidden goes on a View because an <svg> on web doesn't take it.
    <View
      aria-hidden
      testID={`bristol-icon-${type}`}
      style={{
        width: size,
        height: (size * HEIGHT) / WIDTH,
        borderRadius: (radii.picture * size) / WIDTH,
        backgroundColor: selected ? colors.pictureBoxSelected : colors.pictureBox,
      }}>
      <Svg width={size} height={(size * HEIGHT) / WIDTH} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} fill="none">
        {LUMPS[type]?.map(([x, y, r]) => <Circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={brown} />)}
        {type === 3 ? (
          <>
            <Path d="M22.5 25h35" stroke={brown} strokeWidth={15} strokeLinecap="round" />
            <Path d="M29.5 18.5l3 5.5M39 27l2 5M50.5 18.5l3 5" stroke={colors.stoolCrack} strokeWidth={1.8} strokeLinecap="round" />
          </>
        ) : null}
        {type === 4 ? (
          <Path d="M19 30C24 17 33 17 40 25S56 31 61 21" stroke={brown} strokeWidth={11} strokeLinecap="round" />
        ) : null}
        {type === 5 ? (
          <>
            <Ellipse cx={22.5} cy={22} rx={7} ry={5} fill={brown} />
            <Ellipse cx={40.5} cy={30} rx={7.5} ry={5} fill={brown} />
            <Ellipse cx={57.5} cy={20.5} rx={7} ry={5} fill={brown} />
          </>
        ) : null}
        {type === 6 ? <Path d={MUSHY} fill={brown} /> : null}
        {type === 7 ? (
          <>
            <Path d={PUDDLE} fill={brown} />
            <Circle cx={23} cy={17} r={2.4} fill={brown} />
            <Circle cx={56} cy={17} r={2.4} fill={brown} />
          </>
        ) : null}
      </Svg>
    </View>
  );
}
