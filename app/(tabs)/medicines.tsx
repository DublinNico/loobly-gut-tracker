import { ScreenPlaceholder } from '@/components/ScreenPlaceholder';
import { useLanguage } from '@/hooks/useLanguage';

export default function MedicinesScreen() {
  const { t } = useLanguage();
  return <ScreenPlaceholder color="topMedicines" title={t('tabs.medicines')} message={t('safety.medicines')} />;
}
