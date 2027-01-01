// =============================================================================
// hooks/useTabBar.ts: the floating tab bar's size, and the room it takes up
// -----------------------------------------------------------------------------
// The bar floats over the screen (app/(tabs)/_layout.tsx), so each tab leaves
// `space` free at the bottom: nothing ends up hidden behind it.
// =============================================================================
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tabNamesFit } from '@/lib/layout';
import { edge, spacing, typeScale } from '@/theme';

/** From the sides and the bottom of the screen (docs/REDESIGN.md). */
export const BAR_SIDE = 16;
const BAR_BOTTOM = 18;
export const BAR_PADDING = 10;
export const TAB_ICON = 22;
const TAB_MIN_HEIGHT = 54;

export function useTabBar() {
  const { width, fontScale } = useWindowDimensions();
  // Above the phone's own buttons or gesture line, if it has one.
  const bottom = Math.max(BAR_BOTTOM, useSafeAreaInsets().bottom + spacing.sm);
  const tabWidth = (width - 2 * (BAR_SIDE + BAR_PADDING + edge.card)) / 4;
  const showNames = tabNamesFit(tabWidth, fontScale);
  const nameHeight = showNames ? typeScale.label.lineHeight * fontScale : 0;
  const tabHeight = Math.max(TAB_MIN_HEIGHT, TAB_ICON + nameHeight + spacing.md);
  const height = tabHeight + 2 * (BAR_PADDING + edge.card);
  return { bottom, tabHeight, height, showNames, space: bottom + height };
}
