import { Link, Stack } from 'expo-router';
import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useLanguage } from '@/hooks/useLanguage';
import { makeStyles } from '@/hooks/useTheme';
import { spacing, touchTarget } from '@/theme';

export default function NotFoundScreen() {
  const { t } = useLanguage();
  const styles = useStyles();
  return (
    <>
      <Stack.Screen options={{ title: t('notFound.title') }} />
      <View style={styles.container}>
        <AppText weight="black" variant="question">
          {t('notFound.message')}
        </AppText>
        <Link href="/" style={styles.link}>
          <AppText weight="extraBold" style={styles.linkText}>
            {t('notFound.link')}
          </AppText>
        </Link>
      </View>
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: colors.page,
  },
  link: {
    marginTop: spacing.md,
    minHeight: touchTarget,
    paddingVertical: spacing.md,
  },
  linkText: { textDecorationLine: 'underline' },
}));
