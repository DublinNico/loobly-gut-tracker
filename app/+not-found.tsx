import { Link, Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { colors, spacing, touchTarget } from '@/theme';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Oops!' }} />
      <View style={styles.container}>
        <AppText weight="extraBold" style={styles.title}>
          This screen doesn&apos;t exist.
        </AppText>
        <Link href="/" style={styles.link}>
          <AppText color="olive" weight="extraBold">
            Go to Today
          </AppText>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: colors.bg,
  },
  title: {
    fontSize: 20,
  },
  link: {
    marginTop: spacing.md,
    minHeight: touchTarget,
    paddingVertical: spacing.md,
  },
});
