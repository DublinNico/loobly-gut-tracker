// =============================================================================
// components/QuickLogButton.tsx: a round button that logs with one tap: Water
// -----------------------------------------------------------------------------
// Quick logs save on one tap, with no form. CLAUDE.md Motion, "Confirm saves":
// the circle's icon turns into a tick and the circle pulses once (~300ms) with a
// haptic, never just a label swap.
//
// - Looks like the other round buttons on Today (ProgressCircle).
// - `actions`: what else TalkBack can do from here (remove a glass, change the
//   goal). The long press is one of them.
// - The haptic fires on the tap itself (feedback within 100ms); the tick and
//   pulse play when the parent bumps `confirmKey` (the total has changed).
// - Reduce Motion: the tick still shows, but no pulse (no scaling).
// - Interruptible: a tap during the pulse is a new tap, straight away.
// =============================================================================

import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import type { LogIconName } from '@/components/LogIcon';
import { CircleFace, CircleName } from '@/components/ProgressCircle';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { spacing, type ColorName } from '@/theme';

/** The pulse: up to 106% and back, in 300ms (CLAUDE.md Motion). */
export const PULSE_MS = 300;
const PULSE_SCALE = 1.06;
/** How long the tick stays before the drop comes back. */
export const TICK_MS = 1200;

type QuickLogButtonProps = {
  /** Its name, e.g. "Water". */
  name: string;
  /** The icon until the tick shows. */
  icon: LogIconName;
  color: ColorName;
  /** How much of the ring is filled, 0 to 1. */
  part: number;
  /** What TalkBack reads, e.g. "Add a glass of water, 3 glasses today". */
  accessibilityLabel: string;
  /** The tap. Called straight away; the parent updates the screen first, then saves. */
  onPress: () => void;
  /** Bump this (0, 1, 2…) when a tap was counted: plays the tick and the pulse. */
  confirmKey: number;
  /** A long press, e.g. "Remove all water today". */
  onLongPress?: () => void;
  /** Offered to TalkBack as actions on this button, by name. */
  actions?: readonly { name: string; label: string; run: () => void }[];
  /** Layout from the parent, e.g. { flex: 1 } in a row. */
  style?: StyleProp<ViewStyle>;
};

export function QuickLogButton({
  name,
  icon,
  color,
  part,
  accessibilityLabel,
  onPress,
  confirmKey,
  onLongPress,
  actions = [],
  style,
}: QuickLogButtonProps) {
  const reduceMotion = useReduceMotion();
  // One animated value for the button's whole life (made once, not per render).
  const [scale] = useState(() => new Animated.Value(1));
  // The tick shows for the latest counted tap until its TICK_MS is up:
  // `untickedKey` catches up with `confirmKey` when the timer ends.
  const [untickedKey, setUntickedKey] = useState(0);
  const ticked = confirmKey !== 0 && confirmKey !== untickedKey;

  useEffect(() => {
    if (confirmKey === 0) return; // first render: nothing was logged yet
    if (!reduceMotion) {
      scale.setValue(1);
      // Ease in and out, never linear (Motion). A new tap restarts it.
      Animated.sequence([
        Animated.timing(scale, {
          toValue: PULSE_SCALE,
          duration: PULSE_MS / 2,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(scale, { toValue: 1, duration: PULSE_MS / 2, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]).start();
    }
    const timer = setTimeout(() => setUntickedKey(confirmKey), TICK_MS);
    return () => clearTimeout(timer);
    // reduceMotion is read, not watched: flipping the setting mustn't replay the pulse.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmKey, scale]);

  // Reduce Motion turned on mid-pulse: stop the pulse and settle at full size
  // (a separate effect, so flipping the setting never replays the pulse).
  useEffect(() => {
    if (!reduceMotion) return;
    scale.stopAnimation();
    scale.setValue(1);
  }, [reduceMotion, scale]);

  function press() {
    // Haptics have their own on/off toggle (Settings, later); a phone without
    // a vibration motor just ignores this.
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress();
  }

  function longPress() {
    if (!onLongPress) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onLongPress();
  }

  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <Pressable
        onPress={press}
        onLongPress={onLongPress ? longPress : undefined}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityActions={actions.map(({ name: action, label }) => ({ name: action, label }))}
        onAccessibilityAction={(e) => {
          const action = actions.find((a) => a.name === e.nativeEvent.actionName);
          if (!action) return;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          action.run();
        }}
        style={styles.button}>
        {({ pressed }) => (
          <>
            <CircleFace
              icon={ticked ? 'tick' : icon}
              color={color}
              part={part}
              pressed={pressed}
              iconTestID={ticked ? 'quick-log-tick' : 'quick-log-icon'}
            />
            <CircleName name={name} />
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ button: { alignItems: 'center', gap: spacing.sm } });
