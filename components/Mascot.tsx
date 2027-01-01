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
//   onIntro  -> launch/intro screens: lighter body + white outline so he
//               stands out on the blue background (CLAUDE.md "Launch")
//
// Usage: <Mascot mood="waving" size={160} />
//        <Mascot mood="happy" animation="idle" playKey={n} />   (Today)
//
// ANIMATION (docs/animations.md; only "idle", animation 3, is built so far):
// Gus is drawn as three stacked layers of the same drawing, each in its own
// Animated.View, so each part moves around its own pivot point:
//   1. sprout  (stem + leaf)          sway around its base (54, 7)
//   2. body    (arms, body, cheeks, mouth)
//   3. eyes    (whites + pupils)      blink around (59, 46)
// and the whole stack drops in and bobs around his bottom centre (52, 96).
// The motion runs on the UI thread (Reanimated), so it never blocks a tap.
// =============================================================================

import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

import { useReduceMotion } from '@/hooks/useReduceMotion';
import { fixedColors as colors } from '@/theme'; // he looks the same in light and dark

export type MascotMood = 'happy' | 'waving' | 'cheering' | 'thinking' | 'onIntro';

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
  /**
   * 'idle' = Today's drop-in, bob, sway and blink (docs/animations.md 3).
   * 'intro' = the first-launch drop from high up, a buzz as he lands, two
   * waves, then the idle bob (docs/animations.md 1).
   * 'cheer' = one celebration jump: a small crouch, up, a squash and stretch
   * on landing, a little hop; the sprout lags and settles ~100ms after his
   * body (docs/animations.md 5b). Plays once. Default 'none'.
   */
  animation?: 'idle' | 'intro' | 'cheer' | 'none';
  /**
   * Starts the animation: bump it each time the screen gains focus (1, 2, 3…)
   * to replay the drop-in; 0 = stopped (screen not focused).
   */
  playKey?: number;
};

// ---- Shared shapes (SVG path strings copied from the artwork) ---------------
// An SVG path is a list of drawing commands: M = move to, C = curve,
// q = small curve, h = horizontal line, z = close the shape.

// The whole bean outline (his body).
const BODY =
  'M56 6C80 6 92 28 90 52C88 78 72 96 50 96C27 96 12 82 13 63C14 52 24 47 26 39C28 31 19 25 23 16C27 8 40 6 56 6Z';
// The sprout: a short stem and one leaf.
const STEM = 'M54 7q-2-7 3-12';
const LEAF = 'M57 -5q10-7 18 1q-10 6-18-1z';
// Arms raised in a wave (waving, onIntro) or high up (cheering).
const ARMS_WAVE = ['M18 60q-14-4-16-20', 'M89 56q12-6 12-22'];
const ARMS_CHEER = ['M18 58q-16-12-14-34', 'M89 54q14-12 10-34'];

// All moods use the same "viewBox" (the drawing's coordinate area), so
// swapping moods never makes Gus jump. Cheering's arms reach highest, so the
// box is sized to fit them: x from -8, y from -22, 120 wide, 124 tall.
const VIEW_BOX = '-8 -22 120 124';
const VB = { x: -8, y: -22, w: 120, h: 124 };
export const ASPECT = VB.h / VB.w; // height / width

/** A pivot in Gus's SVG coordinates as a transformOrigin on the layer, e.g. "50% 95%". */
function origin(x: number, y: number): string {
  return `${(((x - VB.x) / VB.w) * 100).toFixed(2)}% ${(((y - VB.y) / VB.h) * 100).toFixed(2)}%`;
}

// ---- Timings and easings (docs/animations.md) ------------------------------------
const ORIGIN_GUS = origin(52, 96);
const ORIGIN_SPROUT = origin(54, 7);
const ORIGIN_EYES = origin(59, 46);
const ORIGIN_SHADOW = origin(52, 97);
const ORIGIN_ARM_R = origin(89, 56);
// Cheering's arms swing around their shoulders (docs/animations.md 5).
const ORIGIN_CHEER_L = origin(18, 58);
const ORIGIN_CHEER_R = origin(89, 54);
const gentle = Easing.inOut(Easing.sin);
const out = Easing.out(Easing.cubic);
/** The drop-in: 600ms, falling (330ms), squash, a small rebound and settle. */
export const DROP_MS = 600;
const DROP_FROM = -60; // SVG units above his resting place
const BOB_HALF_MS = 1300; // 2.6s loop: up, then down
const BOB_UP = -5;
const SWAY_HALF_MS = 1100; // 2.2s loop: one side, then the other
const SWAY_DEG = 6;
const BLINK_EVERY_MS = 4000;
const BLINK_HALF_MS = 80; // 160ms blink: close, then open
/** The intro (docs/animations.md 1): 800ms drop from 160 up, landing at 440ms. */
export const INTRO_DROP_MS = 800;
export const INTRO_LAND_MS = 440;
const WAVE_DEG = -22;
const WAVE_LEG_MS = 125; // two waves (out, back, out, back) in 500ms
/** The cheer (docs/animations.md 5b): crouch 100ms, jump, land at 400ms, hop, settled by 700ms. */
export const CHEER_LAND_MS = 400;
export const CHEER_MS = 700;

export function Mascot({ mood = 'happy', size = 72, accessibilityLabel, animation = 'none', playKey = 0 }: MascotProps) {
  const onIntro = mood === 'onIntro';
  // Waving moods draw their right arm in its own layer (it waves in the intro).
  const waves = mood === 'waving' || onIntro;
  const reduceMotion = useReduceMotion();
  // SVG units -> dp at this size (the drop and bob are in SVG units).
  const unit = size / VB.w;

  // One shared value per moving thing; the styles below read them on the UI thread.
  const dropY = useSharedValue(0);
  const bobY = useSharedValue(0);
  const squashX = useSharedValue(1);
  const squashY = useSharedValue(1);
  const sway = useSharedValue(0);
  const blink = useSharedValue(1);
  const grow = useSharedValue(1); // intro: 0.8 -> 1
  const fade = useSharedValue(1); // intro: 0 -> 1
  const wave = useSharedValue(0); // right arm, degrees
  const armSwing = useSharedValue(0); // cheer: arms swing, degrees (left +, right −)
  const shadowIn = useSharedValue(1); // intro: shadow 0.3 -> 1

  useEffect(() => {
    const all = [dropY, bobY, squashX, squashY, sway, blink, grow, fade, wave, shadowIn, armSwing];
    let landTimer: ReturnType<typeof setTimeout> | undefined;
    const reset = () => {
      clearTimeout(landTimer);
      all.forEach((v) => cancelAnimation(v));
      grow.value = 1;
      fade.value = 1;
      wave.value = 0;
      armSwing.value = 0;
      shadowIn.value = 1;
      dropY.value = 0;
      bobY.value = 0;
      squashX.value = 1;
      squashY.value = 1;
      sway.value = 0;
      blink.value = 1;
    };
    // Not animated, not focused, or Reduce Motion: Gus stays still.
    if (animation === 'none' || playKey === 0 || reduceMotion) {
      reset();
      return;
    }
    reset();
    if (animation === 'cheer') {
      // CHEER (CLAUDE.md Motion: Gus): a small crouch before the jump (squash
      // down), up 24 (stretched tall), down, squash on landing, a hop of 10,
      // settle. Ease in and out, never linear.
      const t = (to: number, duration: number, easing = gentle) => withTiming(to, { duration, easing });
      dropY.value = withSequence(
        withDelay(100, t(-24, 150, out)),
        t(0, 150, Easing.in(Easing.quad)),
        t(-10, 120, out),
        t(0, 180, gentle),
      );
      squashX.value = withSequence(
        t(1.08, 100, out), // crouch: wider...
        t(0.94, 150, out), // ...then stretched thin on the way up
        withDelay(150, t(1.12, 50, out)), // landing squash
        t(0.97, 120),
        t(1, 130),
      );
      squashY.value = withSequence(
        t(0.9, 100, out), // ...and lower
        t(1.08, 150, out), // tall on the way up
        withDelay(150, t(0.86, 50, out)),
        t(1.04, 120),
        t(1, 130),
      );
      // The sprout lags behind his body: it tips back as he rises, swings
      // forward as he lands, and settles ~100ms after he does.
      sway.value = withSequence(
        withDelay(100, t(-10, 150, out)),
        t(8, 150),
        withDelay(CHEER_MS - CHEER_LAND_MS, t(0, 200)),
      );
      // Arms swing ±15°, opposite to each other, 4 swings, then rest (0–640ms).
      armSwing.value = withSequence(t(15, 80), t(-15, 160), t(15, 160), t(-15, 160), t(0, 80));
      return reset;
    }
    const intro = animation === 'intro';
    // Then, in both: bob, sway and blink for ever (from step 2 below).
    const settled = intro ? INTRO_DROP_MS + 100 : DROP_MS;
    if (intro) {
      // INTRO (docs/animations.md 1): from 160 up, small and see-through,
      // fall for 440ms, squash on landing (with a light buzz), a small
      // rebound with a stretch, settle by 800ms; then wave twice.
      dropY.value = -160;
      grow.value = 0.8;
      fade.value = 0;
      shadowIn.value = 0.3;
      dropY.value = withSequence(
        withTiming(0, { duration: INTRO_LAND_MS, easing: Easing.in(Easing.quad) }),
        withTiming(-10, { duration: 160, easing: out }),
        withTiming(0, { duration: INTRO_DROP_MS - INTRO_LAND_MS - 160, easing: gentle }),
      );
      grow.value = withTiming(1, { duration: INTRO_LAND_MS, easing: out });
      fade.value = withTiming(1, { duration: 300, easing: out });
      shadowIn.value = withTiming(1, { duration: INTRO_DROP_MS, easing: out });
      squashX.value = withSequence(
        withDelay(INTRO_LAND_MS - 50, withTiming(1.14, { duration: 50, easing: out })),
        withTiming(0.96, { duration: 160, easing: gentle }),
        withTiming(1, { duration: 200, easing: gentle }),
      );
      squashY.value = withSequence(
        withDelay(INTRO_LAND_MS - 50, withTiming(0.84, { duration: 50, easing: out })),
        withTiming(1.05, { duration: 160, easing: gentle }),
        withTiming(1, { duration: 200, easing: gentle }),
      );
      landTimer = setTimeout(() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }, INTRO_LAND_MS);
      const leg = (deg: number) => withTiming(deg, { duration: WAVE_LEG_MS, easing: gentle });
      wave.value = withDelay(INTRO_DROP_MS, withSequence(leg(WAVE_DEG), leg(0), leg(WAVE_DEG), leg(0)));
    }
    // 1. (Today) Drop in once: fall (ease in), land with a squash, a small
    //    rebound with a stretch, then settle (docs/animations.md 3).
    if (!intro) dropY.value = DROP_FROM;
    if (!intro) dropY.value = withSequence(
      withTiming(0, { duration: 330, easing: Easing.in(Easing.quad) }),
      withTiming(-10, { duration: 120, easing: out }),
      withTiming(0, { duration: 150, easing: gentle }),
    );
    if (!intro) squashX.value = withSequence(
      withDelay(280, withTiming(1.14, { duration: 50, easing: out })),
      withTiming(0.96, { duration: 120, easing: gentle }),
      withTiming(1, { duration: 150, easing: gentle }),
    );
    if (!intro) squashY.value = withSequence(
      withDelay(280, withTiming(0.84, { duration: 50, easing: out })),
      withTiming(1.05, { duration: 120, easing: gentle }),
      withTiming(1, { duration: 150, easing: gentle }),
    );
    // 2. Then bob for ever: up 5, down again, 2.6s a loop.
    bobY.value = withDelay(
      settled,
      withRepeat(withSequence(withTiming(BOB_UP, { duration: BOB_HALF_MS, easing: gentle }), withTiming(0, { duration: BOB_HALF_MS, easing: gentle })), -1),
    );
    // 3. The sprout sways −6° ↔ 6°, 2.2s a loop; it starts ~100ms after the
    //    body lands, so it "settles" after him (CLAUDE.md Motion: Gus).
    sway.value = withDelay(
      settled + 100,
      withRepeat(withSequence(withTiming(SWAY_DEG, { duration: SWAY_HALF_MS, easing: gentle }), withTiming(-SWAY_DEG, { duration: SWAY_HALF_MS, easing: gentle })), -1, true),
    );
    // 4. Blink every 4s: eyes squash to 10% and back in 160ms.
    blink.value = withRepeat(
      withSequence(
        withDelay(BLINK_EVERY_MS - 2 * BLINK_HALF_MS, withTiming(0.1, { duration: BLINK_HALF_MS, easing: gentle })),
        withTiming(1, { duration: BLINK_HALF_MS, easing: gentle }),
      ),
      -1,
    );
    return reset; // leaving the screen (or unmounting) stops everything
  }, [animation, playKey, reduceMotion, dropY, bobY, squashX, squashY, sway, blink, grow, fade, wave, shadowIn, armSwing]);

  const gusStyle = useAnimatedStyle(() => ({
    opacity: fade.value,
    transform: [
      { translateY: (dropY.value + bobY.value) * unit },
      { scaleX: grow.value * squashX.value },
      { scaleY: grow.value * squashY.value },
    ],
  }));
  const armStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${wave.value}deg` }] }));
  const cheerArmL = useAnimatedStyle(() => ({ transform: [{ rotate: `${armSwing.value}deg` }] }));
  const cheerArmR = useAnimatedStyle(() => ({ transform: [{ rotate: `${-armSwing.value}deg` }] }));
  const sproutStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${sway.value}deg` }] }));
  const eyesStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: blink.value }] }));
  // His shadow stays on the ground and shrinks while he's up in the air
  // (half size at the top of the drop, a touch smaller at the top of a bob).
  const shadowStyle = useAnimatedStyle(() => {
    const up = -(dropY.value + bobY.value); // 0 on the ground, 60 at the top of the drop
    return { opacity: shadowIn.value, transform: [{ scale: shadowIn.value * (1 - Math.min(up, 60) / 120) }] };
  });

  // Shorthand for SVG line properties we repeat a lot: rounded line ends.
  const round = { strokeLinecap: 'round' as const, fill: 'none' };

  return (
    <View
      // Decorative by default: hidden from screen readers unless a label is given.
      accessible={!!accessibilityLabel}
      accessibilityRole={accessibilityLabel ? 'image' : undefined}
      accessibilityLabel={accessibilityLabel}
      importantForAccessibility={accessibilityLabel ? 'yes' : 'no-hide-descendants'}
      style={{ width: size, height: size * ASPECT }}>
      {/* His shadow on the ground: a flat, soft oval (no blur), outside the
          moving Gus so it stays put while he drops and bobs. */}
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: ORIGIN_SHADOW }, shadowStyle]}>
        <Svg width={size} height={size * ASPECT} viewBox={VIEW_BOX}>
          <Ellipse cx={52} cy={98} rx={28} ry={3.5} fill={colors.gusInk} fillOpacity={onIntro ? 0.2 : 0.1} />
        </Svg>
      </Animated.View>
      {/* The whole of Gus: drops in, squashes, then bobs (pivot: bottom centre). */}
      <Animated.View style={[{ width: size, height: size * ASPECT, transformOrigin: ORIGIN_GUS }, gusStyle]}>
        <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: ORIGIN_SPROUT }, sproutStyle]}>
          <Svg width={size} height={size * ASPECT} viewBox={VIEW_BOX}>
            {/* ---- Sprout ---- */}
            {onIntro && <Path d={STEM} stroke={colors.white} strokeWidth={5} {...round} />}
            <Path
              d={LEAF}
              fill={colors.gusRim}
              stroke={onIntro ? colors.white : undefined}
              strokeWidth={onIntro ? 1.5 : 0}
              strokeLinejoin="round"
            />
            <Path d={STEM} stroke={colors.gusStem} strokeWidth={3} {...round} />
          </Svg>
        </Animated.View>
        {/* The right arm (waving moods): its own layer, so it can wave around the shoulder. */}
        {waves ? (
          <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: ORIGIN_ARM_R }, armStyle]}>
            <Svg width={size} height={size * ASPECT} viewBox={VIEW_BOX}>
              {onIntro ? <Path d={ARMS_WAVE[1]} stroke={colors.white} strokeWidth={9} {...round} /> : null}
              <Path d={ARMS_WAVE[1]} stroke={onIntro ? colors.gusOnIntro : colors.gusRim} strokeWidth={7} {...round} />
            </Svg>
          </Animated.View>
        ) : null}
        {/* Cheering: each raised arm in its own layer, so it can swing at the shoulder. */}
        {mood === 'cheering'
          ? ARMS_CHEER.map((d, i) => (
              <Animated.View
                key={d}
                style={[StyleSheet.absoluteFill, { transformOrigin: i === 0 ? ORIGIN_CHEER_L : ORIGIN_CHEER_R }, i === 0 ? cheerArmL : cheerArmR]}>
                <Svg width={size} height={size * ASPECT} viewBox={VIEW_BOX}>
                  <Path d={d} stroke={colors.gusRim} strokeWidth={8} {...round} />
                </Svg>
              </Animated.View>
            ))
          : null}
        {/* Left arm, body, cheeks and mouth: move only with the whole of Gus. */}
        <View style={StyleSheet.absoluteFill}>
          <Svg width={size} height={size * ASPECT} viewBox={VIEW_BOX}>
            {/* ---- Arms (drawn first so the body sits on top of them) ---- */}
            {mood === 'waving' && <Path d={ARMS_WAVE[0]} stroke={colors.gusRim} strokeWidth={7} {...round} />}
            {/* On the intro: a wide white line under a narrower green one = a green arm with a white outline. */}
            {onIntro && <Path d={ARMS_WAVE[0]} stroke={colors.white} strokeWidth={9} {...round} />}
            {onIntro && <Path d={ARMS_WAVE[0]} stroke={colors.gusOnIntro} strokeWidth={7} {...round} />}

            {/* ---- Body and shine ---- */}
            <Path
              d={BODY}
              fill={onIntro ? colors.gusOnIntro : colors.gusBody}
              stroke={onIntro ? colors.white : undefined}
              strokeWidth={onIntro ? 2.5 : 0}
              strokeLinejoin="round"
            />
            {/* The little white shine on his top right, tilted 35 degrees. */}
            <Ellipse
              cx={72}
              cy={22}
              rx={8}
              ry={4}
              fill={colors.white}
              fillOpacity={onIntro ? 0.6 : 0.55}
              transform="rotate(35 72 22)"
            />

            {/* ---- Face: cheeks and mouth change with the mood (eyes are their own layer) ---- */}
            <Cheeks big={mood === 'cheering'} />
            <Mouth mood={mood} />
          </Svg>
        </View>
        <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: ORIGIN_EYES }, eyesStyle]}>
          <Svg width={size} height={size * ASPECT} viewBox={VIEW_BOX}>
            <Eyes mood={mood} />
          </Svg>
        </Animated.View>
      </Animated.View>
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
        stroke={colors.gusInk}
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
      <Circle cx={49 + pupilX} cy={pupilY} r={3.5} fill={colors.gusInk} />
      <Circle cx={71 + pupilX} cy={pupilY} r={3.5} fill={colors.gusInk} />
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
        <Path d="M50 57q9 16 18 0z" fill={colors.gusInk} />
        <Path d="M54 66q5 3 10 0" stroke={colors.gusTongue} strokeWidth={4} strokeLinecap="round" fill="none" />
      </>
    );
  }
  if (mood === 'thinking') {
    return <Path d="M53 64h12" stroke={colors.gusInk} strokeWidth={4} strokeLinecap="round" fill="none" />;
  }
  return <Path d="M51 62q8 8 16 0" stroke={colors.gusInk} strokeWidth={4} strokeLinecap="round" fill="none" />;
}
