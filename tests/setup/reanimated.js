/* global jest */
// Jest setup: a small stand-in for react-native-reanimated.
// Reanimated runs on the phone's UI thread through native code that Jest
// doesn't have (its own mock needs that native code too in v4). This
// stand-in covers only what the app uses: Animated.View draws a plain View,
// animations jump straight to their end value, and every animation function
// is a jest.fn, so tests can check what was started and what was stopped.
// Tests can make Reduce Motion "on" with:
//   jest.mocked(require('react-native-reanimated').useReducedMotion).mockReturnValue(true)
jest.mock('react-native-reanimated', () => {
  const { View, Easing } = jest.requireActual('react-native');
  const React = jest.requireActual('react');
  const end = (value) => value;
  return {
    __esModule: true,
    default: { View },
    Easing,
    // Like the real one: the same object on every render (an effect that lists
    // it as a dependency only re-runs when something else changes).
    useSharedValue: (initial) => {
      const ref = React.useRef(null);
      if (ref.current === null) ref.current = { value: initial };
      return ref.current;
    },
    useAnimatedStyle: (style) => style(),
    useReducedMotion: jest.fn(() => false),
    withTiming: jest.fn(end),
    withSequence: jest.fn((...steps) => steps[steps.length - 1]),
    withDelay: jest.fn((_ms, animation) => animation),
    withRepeat: jest.fn((animation) => animation),
    cancelAnimation: jest.fn(),
  };
});

// hooks/useReduceMotion.ts also asks React Native when a screen opens. In tests it gives
// the same answer as Reanimated's (mocked) reading above, so a test sets
// Reduce Motion in one place only.
const { AccessibilityInfo } = require('react-native');
AccessibilityInfo.isReduceMotionEnabled = () =>
  Promise.resolve(require('react-native-reanimated').useReducedMotion());
