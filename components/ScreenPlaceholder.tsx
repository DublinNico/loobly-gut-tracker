import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { colors, radii, spacing, typeScale } from '@/theme';

type ScreenPlaceholderProps = {
  title: string;
  message: string;
};

/** Temporary screen body used by the tabs until each one is built. */
export function ScreenPlaceholder({ title, message }: ScreenPlaceholderProps) {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText weight="black" style={styles.title}>
          {title}
        </AppText>
        <AppText color="muted" style={styles.message}>
          {message}
        </AppText>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  title: {
    ...typeScale.title,
  },
  message: {
    ...typeScale.body,
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    overflow: 'hidden',
  },
});
