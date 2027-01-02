// =============================================================================
// app/settings.tsx: Settings
// -----------------------------------------------------------------------------
// Opened from the link at the bottom of Today. Language and Appearance for now;
// each later stage adds its own section (reminders, goals, export).
// A choice shows straight away and is kept on the phone (hooks/useLanguage.tsx,
// hooks/useTheme.tsx).
// =============================================================================
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { choiceStyle } from '@/components/choiceStyle';
import { LogBody, LogHeader, Section } from '@/components/LogScreenParts';
import { useLanguage } from '@/hooks/useLanguage';
import { makeStyles, useTheme } from '@/hooks/useTheme';
import { APPEARANCE_CHOICES, type AppearanceChoice } from '@/lib/appearance';
import { LANGUAGE_CHOICES, LANGUAGE_NAME } from '@/lib/i18n/language';
import type { TextKey } from '@/lib/i18n/translate';
import { radii, rowHeight, spacing } from '@/theme';

const APPEARANCE_TEXT: Record<AppearanceChoice, TextKey> = {
  light: 'settings.light',
  dark: 'settings.dark',
  system: 'settings.matchPhone',
};

export default function SettingsScreen() {
  const styles = useStyles();
  const appearance = useTheme();
  const { t, choice, setChoice } = useLanguage();
  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <LogHeader title={t('settings.title')} closeLabel={t('settings.close')} onClose={() => router.back()} />
      <ScrollView>
        <LogBody>
          <ChoiceList
            title={t('settings.language')}
            choices={LANGUAGE_CHOICES}
            name={(c) => (c === 'system' ? t('settings.matchPhone') : LANGUAGE_NAME[c])}
            picked={choice}
            onPick={setChoice}
          />
          <ChoiceList
            title={t('settings.appearance')}
            choices={APPEARANCE_CHOICES}
            name={(c) => t(APPEARANCE_TEXT[c])}
            picked={appearance.choice}
            onPick={appearance.setChoice}
          />
        </LogBody>
      </ScrollView>
    </SafeAreaView>
  );
}

type ChoiceListProps<C extends string> = {
  title: string;
  choices: readonly C[];
  /** The words for a choice. */
  name: (choice: C) => string;
  picked: C;
  /** false = it couldn't be saved for next time. */
  onPick: (choice: C) => boolean;
};

/** A heading and its choices, one picked. Says so if the pick can't be kept. */
function ChoiceList<C extends string>({ title, choices, name, picked, onPick }: ChoiceListProps<C>) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { t } = useLanguage();
  const [failed, setFailed] = useState(false);
  return (
    <Section title={title}>
      <View style={styles.rows} accessibilityRole="radiogroup" accessibilityLabel={title}>
        {choices.map((c) => (
          <Pressable
            key={c}
            onPress={() => setFailed(!onPick(c))}
            accessibilityRole="radio"
            accessibilityLabel={name(c)}
            accessibilityState={{ checked: picked === c }}
            style={[styles.row, choiceStyle(colors, picked === c)]}>
            <AppText weight="extraBold">{name(c)}</AppText>
          </Pressable>
        ))}
      </View>
      {failed ? (
        <AppText color="brickText" accessibilityLiveRegion="polite">
          {t('settings.notSaved')}
        </AppText>
      ) : null}
    </Section>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.page },
  rows: { gap: spacing.sm },
  row: { minHeight: rowHeight, justifyContent: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.chip },
}));
