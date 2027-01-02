// =============================================================================
// components/ErrorScreen.tsx: shown when a screen crashes or the app can't open
// -----------------------------------------------------------------------------
// Replaces Expo Router's own error screen, which is only in English.
// app/_layout.tsx exports it as ErrorBoundary. It then stands in for the whole
// app, so it brings its own colours and language.
// The technical line under the button is for support (docs/support.md).
// =============================================================================
import type { ErrorBoundaryProps } from 'expo-router';
import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { PillButton } from '@/components/PillButton';
import { LanguageProvider, useLanguage } from '@/hooks/useLanguage';
import { AppearanceProvider, makeStyles } from '@/hooks/useTheme';
import { screenEdge, spacing } from '@/theme';

export function ErrorScreen(props: ErrorBoundaryProps) {
  return (
    <AppearanceProvider>
      <LanguageProvider>
        <Message {...props} />
      </LanguageProvider>
    </AppearanceProvider>
  );
}

function Message({ error, retry }: ErrorBoundaryProps) {
  const styles = useStyles();
  const { t } = useLanguage();
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText weight="black" variant="question" accessibilityRole="header">
          {t('errorScreen.title')}
        </AppText>
        <AppText>{t('errorScreen.message')}</AppText>
        <PillButton label={t('errorScreen.retry')} size="lg" onPress={retry} />
        <AppText variant="small" color="muted">
          {error.message}
        </AppText>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.page },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: screenEdge, paddingVertical: spacing.lg, gap: spacing.md },
}));
