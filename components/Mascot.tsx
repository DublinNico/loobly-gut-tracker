// =============================================================================
// components/Mascot.tsx — Gus, the friendly green kidney bean
// -----------------------------------------------------------------------------
// Drawn from the original artwork in assets/svg/gus/*.svg (see
// docs/artwork.md), copied into react-native-svg elements so Gus:
//   - stays sharp at any size (vectors, not pixels)
//   - uses colours from theme.ts instead of hard-coded hex
//   - can be animated part by part in later stages (wave, bounce)
//
// Moods (all share one body; only arms, eyes and mouth change):
//   happy    -> Today
//   waving   -> onboarding welcome
//   cheering -> Saved screen
//   thinking -> empty states ("nothing logged yet")
//   onOlive  -> launch/intro screens: lighter body + white outline so he
//               stands out on the olive background (CLAUDE.md "Launch")
//
// Usage: <Mascot mood="waving" size={160} />
// =============================================================================

import { View } from 'react-native';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

import { colors } from '@/theme';

export type MascotMood = 'happy' | 'waving' | 'cheering' | 'thinking' | 'onOlive';

type MascotProps = {
  /** Which Gus to show. Defaults to 'happy'. */
  mood?: MascotMood;
  /** Width in dp. Height follows automatically to keep his shape. */
  size?: number;
  /**
   * Screen-reader description. Leave it out when Gus is just decoration
   * (most of the time), so screen readers skip him.
   */
  accessibilityLabel?: string;
};

// ---- Shared shapes (SVG path strings copied from the artwork) ---------------
// An SVG path is a list of drawing commands: M = move to, C = curve,
// q = small curve, h = horizontal line, z = close the shape.

// The whole bean outline (his body).
const BODY =
  'M56 6C80 6 92 28 90 52C88 78 72 96 50 96C27 96 12 82 13 63C14 52 24 47 26 39C28 31 19 25 23 16C27 8 40 6 56 6Z';
// The darker edge down his right side (gives him a bit of depth).
const RIM = 'M56 6C80 6 92 28 90 52C88 78 72 96 50 96';
// On olive the rim sits slightly inside the white outline.
const RIM_ON_OLIVE = 'M56 9C78 10 88 30 87 52C85 76 70 92 50 93';
// The sprout: a short stem and one leaf.
const STEM = 'M54 7q-2-7 3-12';
const LEAF = 'M57 -5q10-7 18 1q-10 6-18-1z';
// Arms raised in a wave (waving, onOlive) or high up (cheering).
const ARMS_WAVE = ['M18 60q-14-4-16-20', 'M89 56q12-6 12-22'];
const ARMS_CHEER = ['M18 58q-16-12-14-34', 'M89 54q14-12 10-34'];

// All moods use the same "viewBox" (the drawing's coordinate area), so
// swapping moods never makes Gus jump. Cheering's arms reach highest, so the
// box is sized to fit them: x from -8, y from -22, 120 wide, 124 tall.
const VIEW_BOX = '-8 -22 120 124';
const ASPECT = 124 / 120; // height / width

export function Mascot({ mood = 'happy', size = 72, accessibilityLabel }: MascotProps) {
  const onOlive = mood === 'onOlive';

  // Shorthand for SVG line properties we repeat a lot: rounded line ends.
  const round = { strokeLinecap: 'round' as const, fill: 'none' };

  return (
    <View
      // Decorative by default: hidden from screen readers unless a label is given.
      accessible={!!accessibilityLabel}
      accessibilityRole={accessibilityLabel ? 'image' : undefined}
      accessibilityLabel={accessibilityLabel}
      importantForAccessibility={accessibilityLabel ? 'yes' : 'no-hide-descendants'}>
      <Svg width={size} height={size * ASPECT} viewBox={VIEW_BOX}>
        {/* ---- Arms (drawn first so the body sits on top of them) ---- */}
        {mood === 'waving' &&
          ARMS_WAVE.map((d) => <Path key={d} d={d} stroke={colors.gusRim} strokeWidth={7} {...round} />)}
        {mood === 'cheering' &&
          ARMS_CHEER.map((d) => <Path key={d} d={d} stroke={colors.gusRim} strokeWidth={8} {...round} />)}
        {onOlive &&
          ARMS_WAVE.map((d) => (
            // A wide white line underneath + a narrower green line on top
            // = a green arm with a white outline.
            <Path key={d} d={d} stroke={colors.white} strokeWidth={9} {...round} />
          ))}
        {onOlive &&
          ARMS_WAVE.map((d) => (
            <Path key={`${d}-fill`} d={d} stroke={colors.gusOnOlive} strokeWidth={7} {...round} />
          ))}

        {/* ---- Sprout ---- */}
        {onOlive && <Path d={STEM} stroke={colors.white} strokeWidth={5} {...round} />}
        <Path
          d={LEAF}
          fill={colors.gusRim}
          stroke={onOlive ? colors.white : undefined}
          strokeWidth={onOlive ? 1.5 : 0}
          strokeLinejoin="round"
        />
        <Path d={STEM} stroke={colors.oliveShadow} strokeWidth={3} {...round} />

        {/* ---- Body, rim and shine ---- */}
        <Path
          d={BODY}
          fill={onOlive ? colors.gusOnOlive : colors.oliveLight}
          stroke={onOlive ? colors.white : undefined}
          strokeWidth={onOlive ? 2.5 : 0}
          strokeLinejoin="round"
        />
        <Path
          d={onOlive ? RIM_ON_OLIVE : RIM}
          stroke={onOlive ? colors.gusRimOnOlive : colors.gusRim}
          strokeWidth={5}
          {...round}
        />
        {/* The little white shine on his top right, tilted 35 degrees. */}
        <Ellipse
          cx={72}
          cy={22}
          rx={8}
          ry={4}
          fill={colors.white}
          fillOpacity={onOlive ? 0.6 : 0.55}
          transform="rotate(35 72 22)"
        />

        {/* ---- Face: eyes, cheeks and mouth change with the mood ---- */}
        <Eyes mood={mood} />
        <Cheeks big={mood === 'cheering'} />
        <Mouth mood={mood} />
      </Svg>
    </View>
  );
}

// ---- Face parts --------------------------------------------------------------
// Small helper components keep the main drawing readable.

/** Eyes: closed happy arcs when cheering; otherwise white ovals with pupils. */
function Eyes({ mood }: { mood: MascotMood }) {
  if (mood === 'cheering') {
    // Two upside-down "U" shapes = eyes squeezed shut with joy.
    return (
      <Path
        d="M43 46q5-7 10 0M65 46q5-7 10 0"
        stroke={colors.ink}
        strokeWidth={4}
        strokeLinecap="round"
        fill="none"
      />
    );
  }
  // Thinking: pupils move up and to the right, as if he's pondering.
  const pupilX = mood === 'thinking' ? 2 : 0;
  const pupilY = mood === 'thinking' ? 43 : 48;
  return (
    <>
      <Ellipse cx={48} cy={46} rx={6} ry={8} fill={colors.white} />
      <Ellipse cx={70} cy={46} rx={6} ry={8} fill={colors.white} />
      <Circle cx={49 + pupilX} cy={pupilY} r={3.5} fill={colors.ink} />
      <Circle cx={71 + pupilX} cy={pupilY} r={3.5} fill={colors.ink} />
    </>
  );
}

/** Pink cheeks; slightly bigger and higher when he's cheering. */
function Cheeks({ big }: { big: boolean }) {
  const r = big ? 6 : 5;
  const cy = big ? 58 : 60;
  return (
    <>
      <Circle cx={38} cy={cy} r={r} fill={colors.gusCheek} />
      <Circle cx={80} cy={cy} r={r} fill={colors.gusCheek} />
    </>
  );
}

/** Mouth: open grin with tongue (cheering), flat line (thinking), or smile. */
function Mouth({ mood }: { mood: MascotMood }) {
  if (mood === 'cheering') {
    return (
      <>
        <Path d="M50 57q9 16 18 0z" fill={colors.ink} />
        <Path d="M54 66q5 3 10 0" stroke={colors.gusTongue} strokeWidth={4} strokeLinecap="round" fill="none" />
      </>
    );
  }
  if (mood === 'thinking') {
    return <Path d="M53 64h12" stroke={colors.ink} strokeWidth={4} strokeLinecap="round" fill="none" />;
  }
  return <Path d="M51 62q8 8 16 0" stroke={colors.ink} strokeWidth={4} strokeLinecap="round" fill="none" />;
}
