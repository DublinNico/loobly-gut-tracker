// =============================================================================
// components/LogTile.tsx: one big coloured tile on Today, e.g. "Stool"
// -----------------------------------------------------------------------------
// From the Today wireframe (assets/loobly-wireframes/screens/Main.png):
//
//   [ (+)        ] [ (fork)     ] [ (flame)     ]
//   [ Stool      ] [ Meal       ] [ Heartburn   ]
//   [ (smile)              ] [ (drop)            ]   <- Mood (Stage 7b),
//   [ Mood                 ] [ + Glass of water   750 ml  ]      + Glass of water (QuickLogButton)
//
// - Solid in the log type's own colour (olive light = stool, terracotta = meal,
//   mustard = heartburn, berry = mood, teal = water): the colour says what the
//   tile logs, so these are the CLAUDE.md exception to "one solid primary".
// - Chunky: 5px darker bottom edge, press = shift down 3px (ChunkyButton).
// - Icon top left, label bottom left; text colour from the variant (ink on
//   light colours, white on dark ones), checked by the contrast test.
// - Grows with the phone's font size (no fixed height, text wraps).
// =============================================================================

import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { chunkyPressStyle } from '@/components/ChunkyButton';
import { buttonVariants, colors, radii, spacing, type ButtonVariant } from '@/theme';

/** Which icon to draw (from assets/svg/icons/log-*.svg). */
export type TileIcon = 'stool' | 'meal' | 'heartburn' | 'water' | 'mood' | 'tick';

/** Smallest tile height in dp (the wireframe's 84). */
export const TILE_MIN_HEIGHT = 84;

/** A log icon, 26dp, drawn in `color`. Simple strokes, readable at 24px. */
export function TileIconView({ icon, color }: { icon: TileIcon; color: string }) {
  const stroke = { stroke: color, strokeWidth: 2.5, strokeLinecap: 'round' as const, fill: 'none' };
  return (
    <Svg width={26} height={26} viewBox="0 0 24 24" aria-hidden>
      {icon === 'stool' ? (
        <>
          <Circle cx={12} cy={12} r={9} {...stroke} />
          <Path d="M12 8v8M8 12h8" {...stroke} />
        </>
      ) : null}
      {icon === 'meal' ? <Path d="M7 3v8a2 2 0 0 0 2 2v8M11 3v8M3 3v8a2 2 0 0 0 2 2M17 3c-2 2-2 6 0 9v9" {...stroke} /> : null}
      {icon === 'heartburn' ? (
        <Path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z" {...stroke} strokeLinejoin="round" />
      ) : null}
      {icon === 'water' ? <Path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z" {...stroke} /> : null}
      {icon === 'mood' ? (
        <>
          <Circle cx={12} cy={12} r={9} {...stroke} />
          <Path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01" {...stroke} />
        </>
      ) : null}
      {icon === 'tick' ? <Path d="M5 12.5l4.5 4.5L19 7.5" {...stroke} strokeWidth={3} strokeLinejoin="round" /> : null}
    </Svg>
  );
}

type LogTileProps = {
  /** Text on the tile, e.g. "Stool". */
  label: string;
  icon: TileIcon;
  /** The log type's colour: oliveLight, terracotta, mustard, berry or teal. */
  variant: ButtonVariant;
  /** What TalkBack reads, e.g. "Log a stool". */
  accessibilityLabel: string;
  /** Omit for a PLACEHOLDER tile: dimmed, not tappable, "not built yet". */
  onPress?: () => void;
  /** Layout from the parent, e.g. { flex: 1 } in a row. */
  style?: StyleProp<ViewStyle>;
};

export function LogTile({ label, icon, variant, accessibilityLabel, onPress, style }: LogTileProps) {
  const v = buttonVariants[variant];
  const placeholder = !onPress;
  return (
    <Pressable
      onPress={onPress}
      disabled={placeholder}
      accessibilityRole="button"
      accessibilityLabel={placeholder ? `${accessibilityLabel}, not built yet` : accessibilityLabel}
      accessibilityState={{ disabled: placeholder }}
      style={({ pressed }) => [tileStyle(variant), chunkyPressStyle(pressed), placeholder && styles.placeholder, style]}>
      <TileIconView icon={icon} color={colors[v.text]} />
      <AppText weight="black" color={v.text}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** The tile's face: shared with the + Glass of water tile (QuickLogButton). */
export function tileStyle(variant: ButtonVariant): ViewStyle {
  const v = buttonVariants[variant];
  return {
    ...styles.tile,
    backgroundColor: colors[v.bg],
    borderColor: colors[v.shadow],
  };
}

const styles = StyleSheet.create({
  tile: {
    minHeight: TILE_MIN_HEIGHT,
    borderRadius: radii.lg,
    padding: spacing.md - spacing.xs, // 12, as in the wireframe
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  placeholder: { opacity: 0.5 },
});
