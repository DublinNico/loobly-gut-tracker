// =============================================================================
// components/TodayTile.tsx: one of Today's four tiles
// -----------------------------------------------------------------------------
//   (icon) Meals      (+)
//   2
//   of 3
// The WHOLE tile is the button, so it's easy to hit; the + shows what a tap
// does. Water's tile does the same but logs straight away (QuickLogButton).
// =============================================================================
import { Pressable, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { RoundIcon } from '@/components/RoundButton';
import { makeStyles, useTheme } from '@/hooks/useTheme';
import { TILE_ICON, TILE_PADDING, TILE_ROUND, tileNameFits } from '@/lib/layout';
import { edge, radii, spacing, type ColorName } from '@/theme';

export type TileIcon = 'stool' | 'meal' | 'heartburn' | 'water' | 'mood' | 'tick';

const ICON_COLOR: Record<TileIcon, ColorName> = {
  stool: 'stoolIcon',
  meal: 'goldIcon',
  heartburn: 'heartburnIcon',
  water: 'blueIcon',
  mood: 'selectedEdge', // the mint that shows on a card
  tick: 'blueIcon',
};

/** A log icon in its own colour (`color` replaces it). Simple strokes, readable at 24px. Decorative. */
export function TileIconView({ icon, size = TILE_ICON, color = ICON_COLOR[icon] }: { icon: TileIcon; size?: number; color?: ColorName }) {
  const { colors } = useTheme();
  const stroke = { stroke: colors[color], strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      {icon === 'stool' ? (
        <>
          <Circle cx={12} cy={12} r={9} {...stroke} />
          <Path d="M12 8v8M8 12h8" {...stroke} />
        </>
      ) : null}
      {icon === 'meal' ? <Path d="M7 3v8a2 2 0 0 0 2 2v8M11 3v8M3 3v8a2 2 0 0 0 2 2M17 3c-2 2-2 6 0 9v9" {...stroke} /> : null}
      {icon === 'heartburn' ? (
        <Path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z" {...stroke} />
      ) : null}
      {icon === 'water' ? <Path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z" {...stroke} /> : null}
      {icon === 'mood' ? (
        <>
          <Circle cx={12} cy={12} r={9} {...stroke} />
          <Path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01" {...stroke} />
        </>
      ) : null}
      {icon === 'tick' ? <Path d="M5 12.5l4.5 4.5L19 7.5" {...stroke} strokeWidth={3} /> : null}
    </Svg>
  );
}

type TileFaceProps = {
  name: string;
  icon: TileIcon;
  /** The big value, e.g. "2" or "Good"; "–" when there's nothing to show. */
  value: string;
  /** Under it, e.g. "of 3". */
  unit: string;
  iconTestID?: string;
};

/** What's drawn on a tile. */
export function TileFace({ name, icon, value, unit, iconTestID }: TileFaceProps) {
  const styles = useStyles();
  const { width, fontScale } = useWindowDimensions();
  const title = (
    <AppText weight="extraBold" style={layout.name}>
      {name}
    </AppText>
  );
  const fits = tileNameFits(width, fontScale);
  return (
    <>
      <View style={layout.top}>
        <View testID={iconTestID}>
          <TileIconView icon={icon} />
        </View>
        {fits ? title : <View style={layout.name} />}
        <View style={styles.round}>
          <RoundIcon icon="plus" />
        </View>
      </View>
      <View>
        {fits ? null : title}
        <AppText weight="black" variant="big">
          {value}
        </AppText>
        <AppText variant="small" color="muted">
          {unit}
        </AppText>
      </View>
    </>
  );
}

/** The tile's card, also used by the water tile. */
export function useTileStyle(): (pressed: boolean) => StyleProp<ViewStyle> {
  const styles = useStyles();
  return (pressed) => [styles.tile, pressed && styles.pressed];
}

type TodayTileProps = Omit<TileFaceProps, 'iconTestID'> & {
  /** What TalkBack reads, e.g. "Log a meal, 2 of 3". */
  accessibilityLabel: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
};

export function TodayTile({ accessibilityLabel, onPress, style, ...face }: TodayTileProps) {
  const tileStyle = useTileStyle();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [tileStyle(pressed), style]}>
      <TileFace {...face} />
    </Pressable>
  );
}

const layout = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  name: { flex: 1 },
});

const useStyles = makeStyles((colors) => ({
  tile: {
    flexGrow: 1, // two tiles side by side stay equally high
    justifyContent: 'space-between',
    gap: spacing.sm,
    padding: TILE_PADDING - edge.card,
    borderRadius: radii.card,
    borderWidth: edge.card,
    borderColor: colors.cardEdge,
    backgroundColor: colors.card,
  },
  pressed: { backgroundColor: colors.roundButton },
  round: {
    width: TILE_ROUND,
    height: TILE_ROUND,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.roundButton,
  },
}));
