// =============================================================================
// components/WaterControls.tsx: the Water tile with its − button
// -----------------------------------------------------------------------------
//   (drop) Water   ( + )
//   1.25           ( − )   <- − : only when there's water today
//   litres
//
// - Tap the tile: one glass (250 ml), straight away (QuickLogButton).
// - −: takes off today's newest glass, any time. A separate button sitting
//   over the tile's corner (not inside it), so TalkBack reads it on its own.
// - Long press on the tile (or TalkBack's "Remove all water today" action):
//   asks first, then takes off every glass of today.
// - Past 4 L, at each whole litre (4 L, 5 L…), + asks first: catches a run of
//   taps by mistake. Not a limit: "Add a glass" adds it.
// - No Undo toast: a wrong tap on + is fixed with −. The logic lives in
//   hooks/useTodayWater.ts; this file only draws.
// =============================================================================

import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/AppText';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { PillButton } from '@/components/PillButton';
import { QuickLogButton } from '@/components/QuickLogButton';
import { RoundButton } from '@/components/RoundButton';
import { TILE_PADDING, TILE_ROUND } from '@/lib/layout';
import { waterTile } from '@/lib/todayTiles';
import {
  needsWaterCheck,
  REMOVE_ALL_WATER,
  REMOVE_LAST_GLASS,
  removeAllWaterMessage,
  waterButtonLabel,
  waterCheckMessage,
} from '@/lib/water';
import { spacing, touchTarget } from '@/theme';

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
      <View style={styles.tile}>
        <QuickLogButton
          style={styles.tile}
          name="Water"
          icon="water"
          {...waterTile(ml)}
          accessibilityLabel={waterButtonLabel(ml)}
          onPress={() => (needsWaterCheck(ml, goalMl) ? setConfirmMore(true) : onAdd())}
          confirmKey={confirmKey}
          onLongPress={hasWater ? () => setConfirmAll(true) : undefined}
          longPressLabel={REMOVE_ALL_WATER}
        />
        {hasWater ? (
          <RoundButton
            icon="minus"
            look="soft"
            drawn={TILE_ROUND}
            label={REMOVE_LAST_GLASS}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              onRemoveLast(); // like +: the tap doesn't wait for the save
            }}
            style={styles.minus}
          />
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
          <PillButton label="Try again" variant="second" onPress={onRetryLoad} />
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

/** 44dp to tap around a smaller circle: this lines the circle up with the + above it. */
const MINUS_EDGE = TILE_PADDING - (touchTarget - TILE_ROUND) / 2;

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  tile: { flexGrow: 1 }, // as high as the tile beside it
  minus: { position: 'absolute', right: MINUS_EDGE, bottom: MINUS_EDGE },
});
