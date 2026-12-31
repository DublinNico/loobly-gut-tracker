// =============================================================================
// components/WaterGoalSheet.tsx: pick your daily water goal (#53)
// -----------------------------------------------------------------------------
//   Daily water goal
//   How much water do you want to drink each day?
//   (1 L) (1.25 L) (1.5 L) … (4 L)      <- chips, one picked
//   If a doctor has told you how much to drink, follow their advice.
//   [ SAVE ]  (olive)
//   [ Cancel ] (outline)
//
// Opened by tapping the water row in Daily goals (Settings will open it too).
// The app never suggests an amount: the user picks, and the safety line points
// anyone with a fluid limit to their doctor (CLAUDE.md: never advise).
// =============================================================================

import { useEffect, useRef, useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { ChunkyButton } from '@/components/ChunkyButton';
import { formatWater, WATER_GOAL_CHOICES, WATER_GOAL_SAFETY } from '@/lib/water';
import { colors, radii, scrim, spacing, typeScale } from '@/theme';

export const WATER_GOAL_SAVE_FAILED = "Couldn't save your goal. Please try again.";

type WaterGoalSheetProps = {
  visible: boolean;
  /** The goal now, picked when the sheet opens. */
  goalMl: number;
  /** Saves the new goal; rejects if the save failed (the sheet then says so and stays open). */
  onSave: (ml: number) => Promise<void>;
  onClose: () => void;
};

export function WaterGoalSheet({ visible, goalMl, onSave, onClose }: WaterGoalSheetProps) {
  // Mounted fresh on each open (see below), so the pick starts at the goal now.
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      {visible ? <Sheet goalMl={goalMl} onSave={onSave} onClose={onClose} /> : null}
    </Modal>
  );
}

function Sheet({ goalMl, onSave, onClose }: Omit<WaterGoalSheetProps, 'visible'>) {
  const [picked, setPicked] = useState(goalMl);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  // False once this sheet has closed (Cancel during a save). A save that
  // finishes after that must not close a picker opened again since.
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  async function save() {
    setSaving(true);
    setFailed(false);
    try {
      await onSave(picked);
      if (mountedRef.current) onClose();
    } catch {
      if (!mountedRef.current) return;
      setFailed(true);
      setSaving(false);
    }
  }

  return (
    <View style={styles.scrim}>
      <View style={styles.card} accessibilityViewIsModal testID="water-goal-sheet">
        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.group}>
            <AppText weight="black" style={styles.title} accessibilityRole="header">
              Daily water goal
            </AppText>
            <AppText color="muted">How much water do you want to drink each day?</AppText>
          </View>
          <View style={styles.chips} accessibilityRole="radiogroup">
            {WATER_GOAL_CHOICES.map((ml) => (
              <Chip
                key={ml}
                label={formatWater(ml)}
                selected={picked === ml}
                onToggle={() => setPicked(ml)}
                tone="teal"
                role="radio"
              />
            ))}
          </View>
          <AppText color="muted" variant="small">
            {WATER_GOAL_SAFETY}
          </AppText>
        </ScrollView>
        {/* Pinned under the choices, always visible. */}
        <View style={styles.buttons}>
          {failed ? (
            <AppText color="brickText" accessibilityLiveRegion="polite">
              {WATER_GOAL_SAVE_FAILED}
            </AppText>
          ) : null}
          <ChunkyButton label="SAVE" onPress={save} disabled={saving} />
          <ChunkyButton label="Cancel" variant="outline" onPress={onClose} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: scrim, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  card: {
    width: '100%',
    maxWidth: 360,
    maxHeight: '90%',
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    padding: spacing.lg,
  },
  // spacing.lg between groups, spacing.sm inside them (design principle).
  body: { gap: spacing.lg },
  group: { gap: spacing.sm },
  title: { ...typeScale.title },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  buttons: { gap: spacing.sm, marginTop: spacing.lg },
});
