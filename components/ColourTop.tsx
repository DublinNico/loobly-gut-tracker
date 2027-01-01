// =============================================================================
// components/ColourTop.tsx: the coloured area at the top of a screen
// -----------------------------------------------------------------------------
//   ColourTop   ends in two round corners (log screens, Medicines)
//   HillTop     ends in a hill that Gus stands behind (Today, Saved)
//
// It scrolls with the page. The strip behind the status bar stays put: the
// screen's own background there has the same colour (LogHeader, or the screen).
// Words on it always use the full `text` colour: muted is too faint there, and so
// is brick, so an error or a GP card never goes on it.
// =============================================================================
import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Ellipse, Path } from 'react-native-svg';

import { ASPECT } from '@/components/Mascot';
import { NightSky } from '@/components/NightSky';
import { useTheme } from '@/hooks/useTheme';
import { pictureSize } from '@/lib/layout';
import { radii, screenEdge, spacing, type ColorName } from '@/theme';

type ColourTopProps = { color: ColorName; children: ReactNode; style?: StyleProp<ViewStyle> };

/** On a log screen: the room between the picture's words, the tiles and the edge. */
export function ColourTop({ color, children, style }: ColourTopProps) {
  const { colors } = useTheme();
  return <View style={[styles.round, { backgroundColor: colors[color] }, style]}>{children}</View>;
}

/** How much lower the hill is at the screen's edges than in the middle. */
export const HILL = 24;
/** How much of Gus's box is below the top of the hill (his feet, his shadow and a little of his body). */
const BEHIND_HILL = 0.122;
const GUS_MIN = 120;

/** Gus as large as there's room for: `rest` is everything else above the fold. */
export function hillGusSize({ windowHeight, rest, max }: { windowHeight: number; rest: number; max: number }): number {
  // Only part of his box is above the hill, so it may be larger than the room left.
  const seen = ASPECT - BEHIND_HILL;
  return pictureSize({ windowHeight: windowHeight / seen, rest: rest / seen, max, min: GUS_MIN });
}

type HillTopProps = ColourTopProps & {
  gusSize: number;
  /** Gus himself. */
  gus: ReactNode;
  /** A moon and stars behind him, in dark mode. */
  night?: boolean;
};

export function HillTop({ color, gusSize, gus, night = false, children, style }: HillTopProps) {
  const { colors, mode } = useTheme();
  const { width } = useWindowDimensions();
  return (
    <View style={[styles.hillTop, { backgroundColor: colors[color] }, style]}>
      {children}
      <View style={[styles.gus, { marginBottom: HILL - gusSize * BEHIND_HILL }]}>
        {night && mode === 'dark' ? <NightSky height={gusSize} /> : null}
        {gus}
      </View>
      {/* The hill is the page's own colour, drawn over Gus's feet. A touch lower
          than the edge, so no line of the top colour shows under it. */}
      <Svg width={width} height={HILL + 1} viewBox={`0 0 100 ${HILL + 1}`} preserveAspectRatio="none" style={styles.hill} pointerEvents="none" aria-hidden>
        <Path d={`M0 ${HILL + 1}V${HILL - 1}Q50 ${1 - HILL} 100 ${HILL - 1}V${HILL + 1}z`} fill={colors.page} />
      </Svg>
    </View>
  );
}


/** The flat oval under a big drawing. */
export function Ground({ width }: { width: number }) {
  const { colors } = useTheme();
  const height = width * 0.1;
  return (
    <Svg width={width} height={height} viewBox="0 0 100 10" aria-hidden>
      <Ellipse cx={50} cy={5} rx={50} ry={5} fill={colors.ground} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  round: { paddingBottom: spacing.lg, gap: spacing.md, borderBottomLeftRadius: radii.top, borderBottomRightRadius: radii.top },
  // What follows slides up by a hair: on some screens a rounding line would show there.
  hillTop: { marginBottom: -1, overflow: 'hidden', paddingHorizontal: screenEdge, alignItems: 'center' },
  gus: { alignSelf: 'stretch', alignItems: 'center' },
  hill: { position: 'absolute', bottom: -1, left: 0 },
});
