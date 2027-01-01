import { Link, Stack } from 'expo-router';
import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { makeStyles } from '@/hooks/useTheme';
import { spacing, touchTarget } from '@/theme';

export default function NotFoundScreen() {
  const styles = useStyles();
  return (
    <>
      <Stack.Screen options={{ title: 'Oops!' }} />
      <View style={styles.container}>
        <AppText weight="black" variant="question">
          This screen doesn&apos;t exist.
        </AppText>
        <Link href="/" style={styles.link}>
          <AppText weight="extraBold" style={styles.linkText}>
            Go to Today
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
