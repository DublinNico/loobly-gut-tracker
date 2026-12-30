// =============================================================================
// components/QuickLogButton.tsx: a one-tap log tile, e.g. "+ Glass of water"
// -----------------------------------------------------------------------------
// Quick logs (+ Glass of water now; more later) save on one tap, with no form.
// CLAUDE.md Motion, "Confirm saves": the tile draws a tick and pulses once
// (~300ms) with a haptic, never just a label swap.
//
//   [ (drop)               ]      [ (tick)               ]  <- right after a tap
//   [ + Glass of water              ]      [ + Glass of water              ]
//   [ 750 ml today         ]      [ 1 L today            ]
//
// - Looks like the other Today tiles (LogTile): solid in its log type's
//   colour (teal for water), chunky bottom edge, press-down.
// - Optional long press (with a TalkBack action of the same name), e.g.
//   "Remove all water today".
// - The haptic fires on the tap itself (feedback within 100ms); the tick and
//   pulse play when the parent bumps `confirmKey` (the total has changed).
// - Reduce Motion: the tick still shows, but no pulse (no scaling).
// - Interruptible: a tap during the pulse is a new tap, straight away.
// =============================================================================

import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/AppText';
import { chunkyPressStyle } from '@/components/ChunkyButton';
import { TileIconView, tileStyle, type TileIcon } from '@/components/LogTile';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { buttonVariants, colors, type ButtonVariant } from '@/theme';

/** The pulse: up to 106% and back, in 300ms (CLAUDE.md Motion). */
export const PULSE_MS = 300;
const PULSE_SCALE = 1.06;
/** How long the tick stays before the drop comes back. */
export const TICK_MS = 1200;

type QuickLogButtonProps = {
  /** Text on the tile, e.g. "+ Glass of water". */
  label: string;
  /** The log type's colour (default teal, for water). */
  variant?: ButtonVariant;
  /** The icon until the tick shows (default the water drop). */
  icon?: TileIcon;
  /** Small text under the label, e.g. "750 ml today". Optional. */
  detail?: string;
  /** What TalkBack reads, e.g. "Add a glass of water, 750 ml today". */
  accessibilityLabel: string;
  /** The tap. Called straight away; the parent updates the screen first, then saves. */
  onPress: () => void;
  /** Bump this (0, 1, 2…) when a tap was counted: plays the tick and the pulse. */
  confirmKey: number;
  /** A long press, e.g. "Remove all water today". Also offered to TalkBack as an action. */
  onLongPress?: () => void;
  /** TalkBack's name for the long press, e.g. "Remove all water today". */
  longPressLabel?: string;
  /** Layout from the parent, e.g. { flex: 1 } in a row. */
  style?: StyleProp<ViewStyle>;
};

export function QuickLogButton({
  label,
  variant = 'teal',
  icon = 'water',
  detail,
  accessibilityLabel,
  onPress,
  confirmKey,
  onLongPress,
  longPressLabel,
  style,
}: QuickLogButtonProps) {
  const textColor = buttonVariants[variant].text;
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
        accessibilityActions={onLongPress && longPressLabel ? [{ name: 'longpress', label: longPressLabel }] : undefined}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'longpress') longPress();
        }}
        style={({ pressed }) => [tileStyle(variant), chunkyPressStyle(pressed)]}>
        <View testID={ticked ? 'quick-log-tick' : 'quick-log-icon'}>
          <TileIconView icon={ticked ? 'tick' : icon} color={colors[textColor]} />
        </View>
        <View>
          <AppText weight="black" color={textColor}>
            {label}
          </AppText>
          {detail ? (
            <AppText weight="extraBold" color={textColor} variant="small">
              {detail}
            </AppText>
          ) : null}
        </View>
      </Pressable>
    </Animated.View>
  );
}
