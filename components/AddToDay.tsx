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
import { useLanguage } from '@/hooks/useLanguage';
import { dayLabel, type LogKind } from '@/lib/calendar';
import type { TextKey } from '@/lib/i18n/translate';
import { addDays } from '@/lib/localDay';

const KINDS = [
  { kind: 'stool', icon: 'stool', spoken: 'history.addStool', screen: '/log-stool' },
  { kind: 'meal', icon: 'meal', spoken: 'history.addMeal', screen: '/log-meal' },
  { kind: 'reflux', icon: 'heartburn', spoken: 'history.addHeartburn', screen: '/log-reflux' },
  { kind: 'checkin', icon: 'mood', spoken: 'today.logMood', screen: '/check-in' },
] as const satisfies readonly { kind: LogKind; icon: LogIconName; spoken: TextKey; screen: string }[];

export function AddToDay({ day, today }: { day: string; today: string }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const name = dayLabel(t, day, today);
  const where =
    day === today
      ? t('history.addToToday')
      : day === addDays(today, -1)
        ? t('history.addToYesterday')
        : t('history.addToDay', { day: name });

  return (
    <>
      <PillButton label={t('history.add')} size="lg" onPress={() => setOpen(true)} accessibilityLabel={t('history.addSpoken', { day: name })} />
      <PopUp visible={open} onClose={close} footer={<TextLink label={t('common.cancel')} onPress={close} />}>
        <AppText weight="black" variant="heading" accessibilityRole="header">
          {t('history.addTitle')}
        </AppText>
        <AppText color="muted">{where}</AppText>
        {KINDS.map(({ kind, icon, spoken, screen }) => (
          <PopUpRow
            key={kind}
            label={t(`kinds.${kind}`)}
            icon={icon}
            accessibilityLabel={t(spoken)}
            onPress={() => {
              close();
              router.push({ pathname: screen, params: { day } });
            }}
          />
        ))}
      </PopUp>
    </>
  );
}
