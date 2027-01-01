// =============================================================================
// components/TabButton.tsx: one tab in the bottom menu
// -----------------------------------------------------------------------------
// As in the wireframes (Main.png): a coloured icon with no words, and a soft
// tinted box round the open tab. TalkBack still says the name ("Today, tab,
// selected"). The drawings come from assets/svg/icons/tab-*.svg,
// except History's calendar.
// =============================================================================

import type { ReactElement } from 'react';
import { Pressable, StyleSheet, type GestureResponderEvent } from 'react-native';
import Svg, { G, Path, Rect } from 'react-native-svg';

import { colors, radii, type ColorName } from '@/theme';

export type TabName = 'Today' | 'History' | 'Medicines' | 'Insights';

/** Each tab's drawing, and the open tab's box: its fill and its thin edge. */
const TABS: Record<TabName, { icon: ReactElement; fill: ColorName; edge: ColorName }> = {
  Today: {
    icon: <Path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" fill={colors.oliveLight} />,
    fill: 'oliveTint',
    edge: 'oliveTintEdge',
  },
  History: {
    icon: (
      <>
        {/* A calendar. Ours, not from the pack: the wireframes had a "+" (Log) here. */}
        <Rect x={3} y={5} width={18} height={16} rx={3.5} fill={colors.terracotta} />
        <Path d="M8 3v4M16 3v4" stroke={colors.terracottaShadow} strokeWidth={2.6} strokeLinecap="round" />
        <Path d="M7 12h2M11 12h2M15 12h2M7 16.5h2M11 16.5h2" stroke={colors.white} strokeWidth={2.6} strokeLinecap="round" />
      </>
    ),
    fill: 'terracottaTint',
    edge: 'terracottaTintEdge',
  },
  Medicines: {
    icon: (
      <G transform="rotate(-40 12 12)">
        <Rect x={3} y={8} width={18} height={8} rx={4} fill={colors.berryLight} />
        <Path d="M12 8h5a4 4 0 0 1 0 8h-5z" fill={colors.mustard} />
      </G>
    ),
    fill: 'berryTint',
    edge: 'berryTintEdge',
  },
  Insights: {
    icon: (
      <>
        <Rect x={3} y={12} width={5} height={9} rx={1.5} fill={colors.tealLight} />
        <Rect x={9.5} y={5} width={5} height={16} rx={1.5} fill={colors.berryLight} />
        <Rect x={16} y={9} width={5} height={12} rx={1.5} fill={colors.insightsRed} />
      </>
    ),
    fill: 'tealTint',
    edge: 'tealTintEdge',
  },
};

/** The button's height; the tab bar adds its own space around it. */
export const TAB_HEIGHT = 52;

type TabButtonProps = {
  tab: TabName;
  /** Is this the open tab? */
  selected: boolean;
  onPress?: ((event: GestureResponderEvent) => void) | null;
  onLongPress?: ((event: GestureResponderEvent) => void) | null;
};

export function TabButton({ tab, selected, onPress, onLongPress }: TabButtonProps) {
  const { icon, fill, edge } = TABS[tab];
  return (
    <Pressable
      onPress={onPress ?? undefined}
      onLongPress={onLongPress ?? undefined}
      accessibilityRole="tab"
      accessibilityLabel={tab}
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.button,
        // Under a finger the box shows straight away, before the tab opens.
        (selected || pressed) && { backgroundColor: colors[fill] },
        selected && { borderColor: colors[edge] },
      ]}>
      <Svg width={30} height={30} viewBox="0 0 24 24" aria-hidden>
        {icon}
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: TAB_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    // Always there but see-through, so nothing moves when a tab opens.
    borderWidth: 2,
    borderColor: 'transparent',
  },
});
