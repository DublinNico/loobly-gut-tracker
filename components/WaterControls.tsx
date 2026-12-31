// =============================================================================
// components/WaterControls.tsx: the + Glass of water tile with its − corner button
// -----------------------------------------------------------------------------
//   [ (drop)            ( − ) ]   <- − : only when there's water today
//   [ + Glass of water                 ]
//   [ 750 ml today            ]
//
// - Tap the tile: one glass (250 ml), straight away (QuickLogButton).
// - −: takes off today's newest glass, any time. A separate button sitting
//   on the tile's corner (not inside it), so TalkBack reads it on its own.
// - Long press on the tile (or TalkBack's "Remove all water today" action):
//   asks first, then takes off every glass of today.
// - Past 4 L, at each whole litre (4 L, 5 L…), + asks first: catches a run of
//   taps by mistake. Not a limit: "Add a glass" adds it.
// - No Undo toast: a wrong tap on + is fixed with −. The logic lives in
//   hooks/useTodayWater.ts; this file only draws.
// =============================================================================

import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/AppText';
import { ChunkyButton } from '@/components/ChunkyButton';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { QuickLogButton } from '@/components/QuickLogButton';
import {
  needsWaterCheck,
  REMOVE_ALL_WATER,
  REMOVE_LAST_GLASS,
  removeAllWaterMessage,
  waterButtonLabel,
  waterCheckMessage,
  waterTodayText,
} from '@/lib/water';
import { colors, spacing, touchTarget } from '@/theme';

type WaterControlsProps = {
  /** Today's total in ml, or null before the first read. */
  ml: number | null;
  /** The user's water goal: "Add another glass?" starts 2 L above it (never below 4 L). null = not known (no question). */
  goalMl?: number | null;
  /** Bumped per counted + tap (tick and pulse). */
  confirmKey: number;
  error: string | null;
  loadFailed: boolean;
  onAdd: () => void;
  onRemoveLast: () => void;
  onRemoveAll: () => void;
  onRetryLoad: () => void;
  /** Layout from the parent, e.g. { flex: 1 } in the tile row. */
  style?: StyleProp<ViewStyle>;
};

export function WaterControls({
  ml,
  goalMl,
  confirmKey,
  error,
  loadFailed,
  onAdd,
  onRemoveLast,
  onRemoveAll,
  onRetryLoad,
  style,
}: WaterControlsProps) {
  const [confirmAll, setConfirmAll] = useState(false);
  // Past 4 L, at each whole litre, + asks first (a run of taps by mistake).
  const [confirmMore, setConfirmMore] = useState(false);
  const hasWater = (ml ?? 0) > 0;

  return (
    <View style={[styles.group, style]}>
      <View>
        <QuickLogButton
          label="+ Glass of water"
          detail={ml === null ? undefined : waterTodayText(ml)}
          accessibilityLabel={waterButtonLabel(ml)}
          onPress={() => (needsWaterCheck(ml, goalMl) ? setConfirmMore(true) : onAdd())}
          confirmKey={confirmKey}
          onLongPress={hasWater ? () => setConfirmAll(true) : undefined}
          longPressLabel={REMOVE_ALL_WATER}
        />
        {hasWater ? (
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              onRemoveLast(); // like + Glass of water: the tap doesn't wait for the save
            }}
            accessibilityRole="button"
            accessibilityLabel={REMOVE_LAST_GLASS}
            style={({ pressed }) => [styles.minus, pressed && styles.minusPressed]}>
            <AppText weight="black" color="white" variant="title">
              −
            </AppText>
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <AppText color="brickText" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
      {loadFailed ? (
        <>
          <AppText color="brickText">Couldn&apos;t load today&apos;s water.</AppText>
          <ChunkyButton label="Try again" variant="outline" onPress={onRetryLoad} />
        </>
      ) : null}

      <ConfirmDialog
        visible={confirmMore}
        title="Add another glass?"
        message={waterCheckMessage(ml ?? 0)}
        cancelLabel="No, that's all"
        confirmLabel="Add a glass"
        onCancel={() => setConfirmMore(false)}
        onConfirm={() => {
          setConfirmMore(false);
          onAdd();
        }}
      />
      <ConfirmDialog
        visible={confirmAll}
        title="Remove all of today's water?"
        message={removeAllWaterMessage(ml ?? 0)}
        cancelLabel="Keep it"
        confirmLabel="Remove all"
        onCancel={() => setConfirmAll(false)}
        onConfirm={() => {
          setConfirmAll(false);
          onRemoveAll();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  // A 44dp circle on the tile's top-right corner, in the tile's darker teal
  // (white text on it passes 4.5:1, contrast test).
  minus: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: touchTarget,
    height: touchTarget,
    borderRadius: touchTarget / 2,
    backgroundColor: colors.tealShadow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  minusPressed: { opacity: 0.7 },
});
