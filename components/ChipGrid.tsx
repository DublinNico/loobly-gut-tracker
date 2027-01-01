// =============================================================================
// components/ChipGrid.tsx: chips in three equal columns, e.g. "Anything else?"
// -----------------------------------------------------------------------------
// At a large font size there are two columns (or one), so words aren't broken.
// =============================================================================
import { Children, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { STACK_ABOVE_FONT_SCALE } from '@/lib/layout';
import { spacing } from '@/theme';

const ONE_COLUMN_ABOVE = 2;

export function ChipGrid({ children }: { children: ReactNode }) {
  const { fontScale } = useWindowDimensions();
  const columns = fontScale > ONE_COLUMN_ABOVE ? 1 : fontScale > STACK_ABOVE_FONT_SCALE ? 2 : 3;
  const chips = Children.toArray(children);
  const rows = Array.from({ length: Math.ceil(chips.length / columns) }, (_, r) => chips.slice(r * columns, (r + 1) * columns));
  return (
    <View style={styles.grid}>
      {rows.map((row, r) => (
        <View key={r} style={styles.row}>
          {/* Empty places keep the last row's chips as wide as the others. */}
          {Array.from({ length: columns }, (_, c) => (
            <View key={c} style={styles.cell}>
              {row[c] ?? null}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  cell: { flex: 1 },
});
