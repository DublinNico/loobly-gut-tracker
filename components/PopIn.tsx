// =============================================================================
// components/PopIn.tsx: something that pops in on the Saved screen
// -----------------------------------------------------------------------------
// Used by the streak and XP cards and a new badge. It starts a moment after the
// screen opens (docs/animations.md 5) and nothing waits for it. Reduce Motion:
// it's simply there.
// =============================================================================
import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { useReduceMotion } from '@/hooks/useReduceMotion';

const POP_DELAY_MS = 300;
const POP_MS = 250;

type PopInProps = { children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string };

export function PopIn({ children, style, testID }: PopInProps) {
  const reduceMotion = useReduceMotion();
  // 0 = hidden and slightly small, 1 = in place.
  const shown = useSharedValue(0);
  useEffect(() => {
    shown.value = reduceMotion
      ? 1
      : withDelay(POP_DELAY_MS, withTiming(1, { duration: POP_MS, easing: Easing.out(Easing.back(1.7)) }));
  }, [reduceMotion, shown]);
  const pop = useAnimatedStyle(() => ({
    opacity: Math.min(1, shown.value), // the pop goes a little past 1
    transform: [{ scale: 0.9 + 0.1 * shown.value }],
  }));
  return (
    <Animated.View style={[style, pop]} testID={testID}>
      {children}
    </Animated.View>
  );
}
