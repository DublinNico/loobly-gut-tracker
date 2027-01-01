// =============================================================================
// components/gallery/GalleryParts.tsx — helpers for the TEMPORARY component
// gallery on the Today tab (app/(tabs)/index.tsx)
// -----------------------------------------------------------------------------
// They live here, not in app/, because Expo Router treats every file in app/
// as a screen. Non-route code (components, hooks, utils) belongs outside app/
// (AGENTS.md). Delete this folder when the real Today screen arrives (Stage 4).
// =============================================================================

import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { spacing } from '@/theme';

/** A titled group. Big gap between sections, small gap inside one. */
export function GallerySection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText weight="black" variant="heading">
        {title}
      </AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
});
