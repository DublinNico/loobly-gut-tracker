// =============================================================================
// app/(tabs)/log.tsx: the Log tab
// -----------------------------------------------------------------------------
// One button per log type that exists. Drinks join here in
// their own stage (no disabled "coming soon" clutter).
// LOG A STOOL is the one solid button; the others are outline (CLAUDE.md).
// =============================================================================

import { router } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { ChunkyButton } from '@/components/ChunkyButton';
import { colors, spacing, typeScale } from '@/theme';

export default function LogScreen() {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* ScrollView: every screen's content area scrolls (CLAUDE.md), so
          nothing is cut off on a short screen or with large text. */}
      <ScrollView contentContainerStyle={styles.content}>
        <AppText weight="black" style={styles.title} accessibilityRole="header">
          Log
        </AppText>
        {/* push opens the modal registered in app/_layout.tsx. */}
        <ChunkyButton label="Log a stool" size="lg" onPress={() => router.push('/log-stool')} />
        <ChunkyButton label="Log a meal" variant="outline" size="lg" onPress={() => router.push('/log-meal')} />
        <ChunkyButton label="Log heartburn" variant="outline" size="lg" onPress={() => router.push('/log-reflux')} />
        <ChunkyButton label="Mood check-in" variant="outline" size="lg" onPress={() => router.push('/check-in')} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.md, gap: spacing.lg },
  title: { ...typeScale.title },
});
