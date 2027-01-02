// =============================================================================
// components/WaterControls.tsx: the Water circle on Today, and its sheet
// -----------------------------------------------------------------------------
//    ( drop )        tap = one glass (250 ml), straight away (QuickLogButton)
//     Water          long press = remove all of today's water (asks first)
//    5 of 8          tap = the sheet: remove a glass, remove all, change the goal
//
// - The circle only adds, so a tap can never take water away by mistake.
// - TalkBack gets every one of these as an action on the circle too.
// - Past 16 glasses, at every fourth one (4 L, 5 L…), a tap asks first: catches a run of
//   taps by mistake. Not a limit: "Add a glass" adds it.
// - No Undo toast: a wrong tap is fixed in the sheet, any time. The logic lives in
//   hooks/useTodayWater.ts; this file only draws.
// =============================================================================

import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/AppText';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { LoadError } from '@/components/DayLog';
import { PillButton } from '@/components/PillButton';
import { PopUp, PopUpRow } from '@/components/PopUp';
import { CircleValue } from '@/components/ProgressCircle';
import { QuickLogButton } from '@/components/QuickLogButton';
import { useLanguage } from '@/hooks/useLanguage';
import type { TextKey } from '@/lib/i18n/translate';
import { waterCircle } from '@/lib/todayCircles';
import {
  needsWaterCheck,
  removeAllWaterMessage,
  waterAmountLabel,
  waterButtonLabel,
  waterCheckMessage,
  waterTodayText,
} from '@/lib/water';
import { spacing, touchTarget } from '@/theme';

type WaterControlsProps = {
  /** Today's total in ml, or null before the first read. */
  ml: number | null;
  /** The user's water goal: "Add another glass?" starts 2 L above it (never below 4 L). null = not known (no question). */
  goalMl: number | null;
  /** Bumped per counted tap (tick and pulse). */
  confirmKey: number;
  /** A glass that couldn't be added or removed. Also shown on Today (WaterProblems). */
  error: TextKey | null;
  onAdd: () => void;
  onRemoveLast: () => void;
  onRemoveAll: () => void;
  onChangeGoal: () => void;
  style?: StyleProp<ViewStyle>;
};

export function WaterControls({ ml, goalMl, confirmKey, error, onAdd, onRemoveLast, onRemoveAll, onChangeGoal, style }: WaterControlsProps) {
  const { t } = useLanguage();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [confirmAll, setConfirmAll] = useState(false);
  // Past 16 glasses, at every fourth one, + asks first (a run of taps by mistake).
  const [confirmMore, setConfirmMore] = useState(false);
  const hasWater = (ml ?? 0) > 0;
  const { value, part } = waterCircle(t, ml, goalMl);

  function removeLast() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onRemoveLast(); // like adding: the tap doesn't wait for the save
  }
  /** One pop-up at a time: the sheet makes way for the next one. */
  function leaveSheetFor(next: () => void) {
    setSheetOpen(false);
    next();
  }

  return (
    <View style={[styles.column, style]}>
      <QuickLogButton
        name={t('kinds.water')}
        icon="water"
        color="water"
        part={part}
        accessibilityLabel={waterButtonLabel(t, ml)}
        onPress={() => (needsWaterCheck(ml, goalMl) ? setConfirmMore(true) : onAdd())}
        confirmKey={confirmKey}
        onLongPress={hasWater ? () => setConfirmAll(true) : undefined}
        actions={[
          ...(hasWater
            ? [
                { name: 'remove-last', label: t('water.removeLast'), run: onRemoveLast },
                { name: 'longpress', label: t('water.removeAll'), run: () => setConfirmAll(true) },
              ]
            : []),
          { name: 'change-goal', label: t('water.changeGoal'), run: onChangeGoal },
        ]}
      />
      <Pressable
        onPress={() => setSheetOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={waterAmountLabel(t, ml, goalMl)}
        accessibilityHint={t('water.amountHint')}
        style={({ pressed }) => [styles.amount, pressed && styles.pressed]}>
        <CircleValue value={value} underlined />
      </Pressable>

      <PopUp
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        testID="water-sheet"
        footer={<PillButton label={t('common.done')} size="lg" onPress={() => setSheetOpen(false)} />}>
        <AppText weight="black" variant="heading" accessibilityRole="header">
          {t('water.sheetTitle')}
        </AppText>
        <AppText color="muted" accessibilityLiveRegion="polite">
          {ml === null ? t('water.loadFailed') : waterTodayText(t, ml)}
        </AppText>
        {/* Announced here too: TalkBack can't reach the same words on Today, behind the pop-up. */}
        {error ? (
          <AppText color="brickText" accessibilityLiveRegion="polite">
            {t(error)}
          </AppText>
        ) : null}
        <PopUpRow label={t('water.removeOne')} accessibilityLabel={t('water.removeLast')} onPress={removeLast} disabled={!hasWater} />
        <PopUpRow label={t('water.removeAll')} onPress={() => leaveSheetFor(() => setConfirmAll(true))} disabled={!hasWater} />
        <PopUpRow label={t('water.changeGoal')} onPress={() => leaveSheetFor(onChangeGoal)} />
      </PopUp>
      <ConfirmDialog
        visible={confirmMore}
        title={t('water.anotherTitle')}
        message={waterCheckMessage(t, ml ?? 0)}
        cancelLabel={t('water.anotherNo')}
        confirmLabel={t('water.anotherYes')}
        onCancel={() => setConfirmMore(false)}
        onConfirm={() => {
          setConfirmMore(false);
          onAdd();
        }}
      />
      <ConfirmDialog
        visible={confirmAll}
        title={t('water.removeAllTitle')}
        message={removeAllWaterMessage(t, ml ?? 0)}
        cancelLabel={t('common.keepIt')}
        confirmLabel={t('water.removeAllYes')}
        onCancel={() => setConfirmAll(false)}
        onConfirm={() => {
          setConfirmAll(false);
          onRemoveAll();
        }}
      />
    </View>
  );
}

/** What went wrong with the water, under the row of circles where there's room for the words. */
export function WaterProblems({ error, loadFailed, onRetryLoad }: { error: TextKey | null; loadFailed: boolean; onRetryLoad: () => void }) {
  const { t } = useLanguage();
  return (
    <>
      {error ? (
        <AppText color="brickText" accessibilityLiveRegion="polite">
          {t(error)}
        </AppText>
      ) : null}
      {loadFailed ? <LoadError text={t('water.loadFailed')} onRetry={onRetryLoad} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  column: { alignItems: 'center' },
  // The words line up with the other circles'; the rest of the 44dp is below them.
  amount: { minHeight: touchTarget, minWidth: touchTarget, paddingHorizontal: spacing.xs },
  pressed: { opacity: 0.6 },
});
