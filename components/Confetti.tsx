// =============================================================================
// components/Confetti.tsx: a short burst of confetti (docs/animations.md 5)
// -----------------------------------------------------------------------------
// 10 small pieces fly out from one point, spin, fall a little and fade, over
// 900ms. Used by the "water goal reached" popup (#53); the Saved screen and
// badges can reuse it. Purely decoration: hidden from screen readers.
//
// Usage: <Confetti playKey={n} />   a new playKey plays it again; 0 = nothing.
// Reduce Motion: draws nothing.
// =============================================================================

import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useReduceMotion } from '@/hooks/useReduceMotion';
import { useTheme } from '@/hooks/useTheme';
import { radii, type ColorName } from '@/theme';

/** How long the burst lasts. */
export const CONFETTI_MS = 900;

type Piece = { x: number; y: number; spin: number; color: ColorName; dot: boolean };

// Fixed end points (not random), so every burst looks the same and tests can
// rely on it. Spread across −110…110 wide and −90…40 high, as the spec says.
const PIECES: readonly Piece[] = [
  { x: -110, y: -40, spin: 300, color: 'yellow', dot: false },
  { x: -80, y: -90, spin: 200, color: 'white', dot: true },
  { x: -45, y: 30, spin: 260, color: 'hard', dot: false },
  { x: -20, y: -80, spin: 340, color: 'yellow', dot: false },
  { x: 10, y: 40, spin: 180, color: 'white', dot: true },
  { x: 30, y: -90, spin: 240, color: 'hard', dot: false },
  { x: 55, y: -20, spin: 320, color: 'yellow', dot: true },
  { x: 80, y: -70, spin: 220, color: 'hard', dot: false },
  { x: 100, y: 20, spin: 280, color: 'white', dot: false },
  { x: 110, y: -50, spin: 360, color: 'yellow', dot: true },
];

/** `spread` = how far the pieces fly: 1 is 110 dp to each side. */
export function Confetti({ playKey, spread = 1 }: { playKey: number; spread?: number }) {
  const reduceMotion = useReduceMotion();
  if (reduceMotion || playKey === 0) return null;
  // A new key draws fresh pieces, so each burst starts from the middle again.
  return (
    <View style={styles.origin} pointerEvents="none" aria-hidden key={playKey}>
      {PIECES.map((p, i) => (
        <ConfettiPiece key={i} piece={p} spread={spread} />
      ))}
    </View>
  );
}

function ConfettiPiece({ piece, spread }: { piece: Piece; spread: number }) {
  const { colors } = useTheme();
  // 0 -> 1 over the burst; every part of the movement is worked out from it.
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(1, { duration: CONFETTI_MS, easing: Easing.out(Easing.cubic) });
  }, [progress]);
  const style = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      // Out to its end point, plus a 20 dp fall that speeds up (p squared).
      transform: [
        { translateX: piece.x * spread * p },
        { translateY: piece.y * spread * p + 20 * p * p },
        { rotate: `${piece.spin * p}deg` },
      ],
      // Fades out over the last third (the last 300ms).
      opacity: p < 2 / 3 ? 1 : (1 - p) * 3,
    };
  });
  return (
    <Animated.View
      style={[piece.dot ? styles.dot : styles.strip, { backgroundColor: colors[piece.color] }, style]}
      testID="confetti-piece"
    />
  );
}

const styles = StyleSheet.create({
  // A zero-size point the pieces fly out from (centred by the parent).
  origin: { position: 'absolute', width: 0, height: 0, alignItems: 'center', justifyContent: 'center' },
  strip: { position: 'absolute', width: 12, height: 6, borderRadius: radii.confettiStrip },
  dot: { position: 'absolute', width: 9, height: 9, borderRadius: radii.confettiDot },
});
