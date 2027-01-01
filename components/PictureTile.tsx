// =============================================================================
// components/PictureTile.tsx: a choice you make by its picture
// -----------------------------------------------------------------------------
//   <PictureRow label="Mood" count={5}>
//     {(width) => MOODS.map((m) => <PictureTile key={m} width={width} ...>)}
//   </PictureRow>
// The seven stool types, four meals, five flames and five faces. They sit on the
// coloured top: see-through white, and the picked one is the page's colour with a
// thick outline. A row is ONE radio group: TalkBack reads "Good, radio button,
// checked".
// =============================================================================
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/hooks/useTheme';
import { tileRow } from '@/lib/layout';
import { edge, radii, spacing, tileEdge, touchTarget } from '@/theme';

type PictureRowProps = {
  /** What TalkBack calls the group. */
  label: string;
  count: number;
  /** Room a word under the tile needs at normal font size. None: the tiles may be as narrow as a finger. */
  wordWidth?: number;
  /** When they don't fit: go sideways (stool types, in order) or onto a second line. */
  overflow?: 'scroll' | 'wrap';
  children: (width: number) => ReactNode;
};

export function PictureRow({ label, count, wordWidth, overflow = 'wrap', children }: PictureRowProps) {
  const { width: screen, fontScale } = useWindowDimensions();
  const { width, gap, fits } = tileRow(count, screen - 2 * tileEdge, wordWidth ? Math.max(touchTarget, wordWidth * fontScale) : undefined);
  const row = (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={[styles.row, { gap }, !fits && overflow === 'wrap' && styles.wrap]}>
      {children(width)}
    </View>
  );
  if (fits || overflow === 'wrap') return row;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      {row}
    </ScrollView>
  );
}

type PictureTileProps = {
  width: number;
  height: number;
  /** Under the tile: a number, or the choice's name. */
  caption: string;
  /** What TalkBack reads, e.g. "Type 4: Smooth and soft, Healthy". */
  accessibilityLabel: string;
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
};

export function PictureTile({ width, height, caption, accessibilityLabel, selected, onSelect, children }: PictureTileProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onSelect}
      accessibilityRole="radio"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: selected }}
      style={[styles.choice, { width }]}>
      {({ pressed }) => (
        <>
          <View
            style={[
              styles.tile,
              { width, height, backgroundColor: colors[selected || pressed ? 'page' : 'tile'] },
              // The outline goes round the outside, so nothing moves when it's picked.
              selected && { margin: -edge.picked, width: width + 2 * edge.picked, height: height + 2 * edge.picked, borderWidth: edge.picked, borderColor: colors.selectedEdge },
            ]}>
            {children}
          </View>
          <AppText weight="black" variant="small" style={styles.caption}>
            {caption}
          </AppText>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The top and side room is for a picked tile's outline.
  row: { flexDirection: 'row', justifyContent: 'center', paddingHorizontal: tileEdge, paddingTop: edge.picked },
  wrap: { flexWrap: 'wrap', rowGap: spacing.gap },
  choice: { alignItems: 'center', gap: spacing.xs + spacing.xxs },
  tile: { borderRadius: radii.chip, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  caption: { textAlign: 'center' },
});
