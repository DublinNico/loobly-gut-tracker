// =============================================================================
// components/WaterGoalSheet.tsx: pick your daily water goal (#53)
// -----------------------------------------------------------------------------
//   Daily water goal
//   How many glasses do you want to drink each day? One glass is 250 ml.
//   (4) (5) (6) … (16)      <- chips, one picked
//   If a doctor has told you how much to drink, follow their advice.
//   [ Save ]
//     Cancel
//
// Opened from the water sheet on Today (Settings will open it too).
// The app never suggests an amount: the user picks, and the safety line points
// anyone with a fluid limit to their doctor (CLAUDE.md: never advise).
// =============================================================================

import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { ChipGrid } from '@/components/ChipGrid';
import { PillButton } from '@/components/PillButton';
import { PopUp } from '@/components/PopUp';
import { TextLink } from '@/components/TextLink';
import { useLanguage } from '@/hooks/useLanguage';
import { formatGlasses, GLASS_ML, glassCount, WATER_GOAL_CHOICES } from '@/lib/water';

type WaterGoalSheetProps = {
  visible: boolean;
  /** The goal now, picked when the sheet opens. */
  goalMl: number;
  /** Saves the new goal; rejects if the save failed (the sheet then says so and stays open). */
  onSave: (ml: number) => Promise<void>;
  onClose: () => void;
};

export function WaterGoalSheet({ visible, ...rest }: WaterGoalSheetProps) {
  // Mounted fresh on each open, so the pick starts at the goal now.
  return visible ? <Sheet {...rest} /> : null;
}

function Sheet({ goalMl, onSave, onClose }: Omit<WaterGoalSheetProps, 'visible'>) {
  const { t } = useLanguage();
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
    <PopUp
      visible
      onClose={onClose}
      testID="water-goal-sheet"
      footer={
        <>
          {failed ? (
            <AppText color="brickText" accessibilityLiveRegion="polite">
              {t('water.goalSaveFailed')}
            </AppText>
          ) : null}
          <PillButton label={t('common.save')} size="lg" onPress={save} disabled={saving} />
          <TextLink label={t('common.cancel')} onPress={onClose} />
        </>
      }>
      <AppText weight="black" variant="heading" accessibilityRole="header">
        {t('water.goalTitle')}
      </AppText>
      <AppText color="muted">{t('water.goalQuestion', { ml: GLASS_ML })}</AppText>
      <View accessibilityRole="radiogroup">
        <ChipGrid>
          {WATER_GOAL_CHOICES.map((ml) => (
            <Chip
              key={ml}
              dense
              label={String(glassCount(ml))}
              accessibilityLabel={formatGlasses(t, ml)}
              selected={picked === ml}
              onToggle={() => setPicked(ml)}
              role="radio"
            />
          ))}
        </ChipGrid>
      </View>
      <AppText color="muted" variant="small">
        {t('safety.waterGoal')}
      </AppText>
    </PopUp>
  );
}
