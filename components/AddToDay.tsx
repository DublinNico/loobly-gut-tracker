// =============================================================================
// components/AddToDay.tsx: "+ Add to this day" in History, and its pop-up
// -----------------------------------------------------------------------------
// Stage 9b (FR-29 #63). For something forgotten: the pop-up has a row for
// each kind of log, and each opens its log screen for the chosen day.
// Mood opens that day's check-in if there already is one (one per day).
// =============================================================================

import { router } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { PillButton } from '@/components/PillButton';
import type { LogIconName } from '@/components/LogIcon';
import { PopUp, PopUpRow } from '@/components/PopUp';
import { TextLink } from '@/components/TextLink';
import { dayLabel } from '@/lib/calendar';

const KINDS = [
  { label: 'Stool', icon: 'stool', spoken: 'Add a stool', screen: '/log-stool' },
  { label: 'Meal', icon: 'meal', spoken: 'Add a meal', screen: '/log-meal' },
  { label: 'Heartburn', icon: 'heartburn', spoken: 'Add heartburn', screen: '/log-reflux' },
  { label: 'Mood', icon: 'mood', spoken: 'Mood check-in', screen: '/check-in' },
] as const satisfies readonly { label: string; icon: LogIconName; spoken: string; screen: string }[];

export function AddToDay({ day, today }: { day: string; today: string }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const name = dayLabel(day, today);

  return (
    <>
      <PillButton label="Add to this day" size="lg" onPress={() => setOpen(true)} accessibilityLabel={`Add to this day, ${name}`} />
      <PopUp visible={open} onClose={close} footer={<TextLink label="Cancel" onPress={close} />}>
        <AppText weight="black" variant="heading" accessibilityRole="header">
          What did you forget?
        </AppText>
        <AppText color="muted">{`It will be added to ${name === 'Today' || name === 'Yesterday' ? name.toLowerCase() : name}.`}</AppText>
        {KINDS.map((kind) => (
          <PopUpRow
            key={kind.label}
            label={kind.label}
            icon={kind.icon}
            accessibilityLabel={kind.spoken}
            onPress={() => {
              close();
              router.push({ pathname: kind.screen, params: { day } });
            }}
          />
        ))}
      </PopUp>
    </>
  );
}
