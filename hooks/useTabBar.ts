// =============================================================================
// hooks/useTabBar.ts: the bottom menu's size
// -----------------------------------------------------------------------------
// A flat bar on the bottom edge (app/(tabs)/_layout.tsx). It takes its own room,
// so nothing on a tab can end up behind it.
// =============================================================================
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tabNamesFit } from '@/lib/layout';
import { spacing, typeScale } from '@/theme';

const BAR_PADDING = spacing.sm;
export const TAB_ICON = 26;
const TAB_MIN_HEIGHT = 56;

export function useTabBar() {
  const { width, fontScale } = useWindowDimensions();
  // Room for the phone's own buttons or gesture line, if it has one.
  const paddingBottom = BAR_PADDING + useSafeAreaInsets().bottom;
  const showNames = tabNamesFit((width - 2 * BAR_PADDING) / 4, fontScale);
  const nameHeight = showNames ? typeScale.label.lineHeight * fontScale : 0;
  const tabHeight = Math.max(TAB_MIN_HEIGHT, TAB_ICON + nameHeight + spacing.gap);
  return { tabHeight, showNames, padding: BAR_PADDING, paddingBottom, height: tabHeight + BAR_PADDING + paddingBottom };
}
