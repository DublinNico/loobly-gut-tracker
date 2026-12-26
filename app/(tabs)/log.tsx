// =============================================================================
// app/(tabs)/log.tsx: the Log tab
// -----------------------------------------------------------------------------
// Stage 3 has one log type, so one button. Meals, heartburn, check-in and
// drinks join here in their own stages (no disabled "coming soon" clutter).
// =============================================================================

import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { ChunkyButton } from '@/components/ChunkyButton';
import { colors, spacing } from '@/theme';

export default function LogScreen() {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.content}>
        <AppText weight="black" style={styles.title} accessibilityRole="header">
          Log
        </AppText>
        {/* push opens the modal registered in app/_layout.tsx. */}
        <ChunkyButton label="Log a stool" size="lg" onPress={() => router.push('/log-stool')} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.md, gap: spacing.lg },
  title: { fontSize: 28 },
});
