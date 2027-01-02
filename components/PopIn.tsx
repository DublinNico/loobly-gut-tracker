// =============================================================================
// components/PopIn.tsx: something that pops in on Saved or Insights
// -----------------------------------------------------------------------------
// Used by the week, the XP, a new badge, and the dots of the stool chart. On
// Saved it starts a moment after the screen opens (docs/animations.md 5).
// Nothing waits for it. Reduce Motion: it's simply there.
// =============================================================================
import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { useReduceMotion } from '@/hooks/useReduceMotion';

const POP_DELAY_MS = 300;
const POP_MS = 250;

type PopInProps = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  /** How long to wait first, in ms. */
  delay?: number;
  /** The size it grows from: 0 = nothing, 1 = full size, so it only fades in. */
  from?: number;
};

export function PopIn({ children, style, testID, delay = POP_DELAY_MS, from = 0.9 }: PopInProps) {
  const reduceMotion = useReduceMotion();
  // 0 = hidden and slightly small, 1 = in place.
  const shown = useSharedValue(0);
  useEffect(() => {
    shown.value = reduceMotion
      ? 1
      : withDelay(delay, withTiming(1, { duration: POP_MS, easing: Easing.out(Easing.back(1.7)) }));
  }, [reduceMotion, shown, delay]);
  const pop = useAnimatedStyle(() => ({
    opacity: Math.min(1, shown.value), // the pop goes a little past 1
    transform: [{ scale: from + (1 - from) * shown.value }],
  }));
  return (
    <Animated.View style={[style, pop]} testID={testID}>
      {children}
    </Animated.View>
  );
}
