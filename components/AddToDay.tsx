// =============================================================================
// components/AddToDay.tsx: "+ Add to this day" in History, and its pop-up
// -----------------------------------------------------------------------------
// Stage 9b (FR-29 #63). For something forgotten: the pop-up has a row for
// each kind of log, and each opens its log screen for the chosen day.
// Mood opens that day's check-in if there already is one (one per day).
// =============================================================================

import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { AppText } from '@/components/AppText';
import { PillButton } from '@/components/PillButton';
import { PopUp } from '@/components/PopUp';
import { TileIconView, type TileIcon } from '@/components/TodayTile';
import { makeStyles } from '@/hooks/useTheme';
import { dayLabel } from '@/lib/calendar';
import { radii, spacing } from '@/theme';

const KINDS = [
  { label: 'Stool', icon: 'stool', spoken: 'Add a stool', screen: '/log-stool' },
  { label: 'Meal', icon: 'meal', spoken: 'Add a meal', screen: '/log-meal' },
  { label: 'Heartburn', icon: 'heartburn', spoken: 'Add heartburn', screen: '/log-reflux' },
  { label: 'Mood', icon: 'mood', spoken: 'Mood check-in', screen: '/check-in' },
] as const satisfies readonly { label: string; icon: TileIcon; spoken: string; screen: string }[];

export function AddToDay({ day, today }: { day: string; today: string }) {
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const name = dayLabel(day, today);

  return (
    <>
      <PillButton label="+ Add to this day" size="lg" onPress={() => setOpen(true)} accessibilityLabel={`Add to this day, ${name}`} />
      <PopUp visible={open} onClose={close} footer={<PillButton label="Cancel" size="lg" variant="second" onPress={close} />}>
        <AppText weight="black" variant="heading" accessibilityRole="header">
          What did you forget?
        </AppText>
        <AppText color="muted">{`It will be added to ${name === 'Today' || name === 'Yesterday' ? name.toLowerCase() : name}.`}</AppText>
        {KINDS.map((kind) => (
          <Pressable
            key={kind.label}
            accessibilityRole="button"
            accessibilityLabel={kind.spoken}
            onPress={() => {
              close();
              router.push({ pathname: kind.screen, params: { day } });
            }}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
            <TileIconView icon={kind.icon} />
            <AppText weight="extraBold">{kind.label}</AppText>
          </Pressable>
        ))}
      </PopUp>
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gap,
    minHeight: 56,
    paddingHorizontal: spacing.md,
    borderRadius: radii.row,
    backgroundColor: colors.roundButton,
  },
  pressed: { backgroundColor: colors.secondPressed },
}));
