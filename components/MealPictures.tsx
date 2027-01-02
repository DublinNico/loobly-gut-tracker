// =============================================================================
// components/MealPictures.tsx: the drawings on Log meal
// -----------------------------------------------------------------------------
//   Plate         broccoli, an egg and a sausage (beside Gus)
//   MealOption    one of the four meal tiles: sunrise, sun, moon, apple
// The pictures are decoration: the meal's name is under each tile.
// =============================================================================
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

import { PictureTile } from '@/components/PictureTile';
import { useLanguage } from '@/hooks/useLanguage';
import { useTheme } from '@/hooks/useTheme';
import { mealTypeLabel, type MealType } from '@/lib/meal';
import { fixedColors as ink } from '@/theme';

export function Plate({ width }: { width: number }) {
  return (
    <Svg width={width} height={width * 0.51} viewBox="0 0 196 100" aria-hidden>
      <Ellipse cx={98} cy={50} rx={98} ry={50} fill={ink.white} />
      <Ellipse cx={98} cy={46} rx={70} ry={33} fill={ink.plate} />
      <Circle cx={70} cy={28} r={25} fill={ink.greens} />
      <Circle cx={52} cy={38} r={15} fill={ink.healthy} />
      <Circle cx={88} cy={40} r={14} fill={ink.healthy} />
      <Path d="M58 60q22 11 42 5" stroke={ink.sausage} strokeWidth={9} strokeLinecap="round" fill="none" />
      <Path d="M100 62c-1-10 2-16 3-26 2-14 12-22 26-22 13 0 23 11 23 24 0 12-8 20-20 22-12 1-22 4-32 2z" fill={ink.yellow} />
      <Circle cx={126} cy={38} r={10} fill={ink.hard} />
    </Svg>
  );
}

/** Eight short rays round a sun at (20, 20). */
const RAYS = 'M20 4v4M20 32v4M4 20h4M32 20h4M8.7 8.7l2.8 2.8M28.5 28.5l2.8 2.8M8.7 31.3l2.8-2.8M28.5 11.5l2.8-2.8';
const HALF_RAYS = 'M20 7v4M6 25h3M31 25h3M9.6 13.6l2.6 2.6M30.4 13.6l-2.6 2.6';

/** A meal's own picture: also on its card (components/MealCard.tsx). */
export function MealPicture({ type }: { type: MealType }) {
  const { colors } = useTheme();
  const line = { stroke: colors.text, strokeWidth: 2.8, strokeLinecap: 'round', fill: 'none' } as const;
  return (
    <Svg width={38} height={38} viewBox="0 0 40 40" aria-hidden>
      {type === 'breakfast' ? (
        <>
          <Path d="M11 31a9 9 0 0 1 18 0z" fill={colors.yellow} />
          <Path d={HALF_RAYS} {...line} />
          <Path d="M5 32.5h30" {...line} />
        </>
      ) : null}
      {type === 'lunch' ? (
        <>
          <Circle cx={20} cy={20} r={9} fill={colors.yellow} />
          <Path d={RAYS} {...line} />
        </>
      ) : null}
      {type === 'dinner' ? <Path d="M17 7a14 14 0 1 0 17 17.5A12 12 0 0 1 17 7z" fill={colors.text} /> : null}
      {type === 'snack' ? (
        <>
          <Path d="M20 13c4-3 12-1 12 8 0 7-5 13-8.500 13-1.500 0-2-.700-3.500-.700s-2 .700-3.500 .700C13 34 8 28 8 21c0-9 8-11 12-8z" fill={colors.apple} />
          <Path d="M20 13c0-4 1.500-6 4.500-7" {...line} />
        </>
      ) : null}
    </Svg>
  );
}

type MealOptionProps = { type: MealType; width: number; selected: boolean; onSelect: (type: MealType) => void };

export function MealOption({ type, width, selected, onSelect }: MealOptionProps) {
  const { t } = useLanguage();
  return (
    <PictureTile
      width={width}
      height={56}
      caption={mealTypeLabel(t, type)}
      accessibilityLabel={mealTypeLabel(t, type)}
      selected={selected}
      onSelect={() => onSelect(type)}>
      <MealPicture type={type} />
    </PictureTile>
  );
}
