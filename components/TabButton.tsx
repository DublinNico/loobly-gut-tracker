// =============================================================================
// components/TabButton.tsx: one tab in the bottom menu
// -----------------------------------------------------------------------------
// An outline icon with its name under it; the open tab is bolder and darker
// (yellow in dark mode). All four look the same (docs/REDESIGN.md). With a very large font the names no longer
// fit, so only the icons show. TalkBack always says "Today, tab, selected".
// =============================================================================

import { Pressable, StyleSheet, type GestureResponderEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { TAB_ICON } from '@/hooks/useTabBar';
import { useLanguage } from '@/hooks/useLanguage';
import { useTheme } from '@/hooks/useTheme';
import { radii, spacing } from '@/theme';

export type TabName = 'today' | 'history' | 'medicines' | 'insights';

const ICON: Record<TabName, string> = {
  today: 'M4 11l8-7 8 7v8.5a.5.5 0 0 1-.5.5H15v-5.5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1V20H4.5a.5.5 0 0 1-.5-.5z',
  history: 'M6 5.5h12a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7.5a2 2 0 0 1 2-2zM4 10.5h16M8.5 3.5v4M15.5 3.5v4',
  medicines: 'M5.3 11.7l6.4-6.4a4.95 4.95 0 0 1 7 7l-6.4 6.4a4.95 4.95 0 0 1-7-7zM8.5 8.5l7 7',
  insights: 'M6 20v-6M12 20V4M18 20v-9',
};

type TabButtonProps = {
  tab: TabName;
  /** Is this the open tab? */
  selected: boolean;
  height: number;
  showName: boolean;
  onPress?: ((event: GestureResponderEvent) => void) | null;
  onLongPress?: ((event: GestureResponderEvent) => void) | null;
};

export function TabButton({ tab, selected, height, showName, onPress, onLongPress }: TabButtonProps) {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const name = t(`tabs.${tab}`);
  const color = selected ? 'tabOpen' : 'tab';
  return (
    <Pressable
      onPress={onPress ?? undefined}
      onLongPress={onLongPress ?? undefined}
      accessibilityRole="tab"
      accessibilityLabel={name}
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.button,
        { height },
        // Under a finger it changes straight away, before the tab opens.
        pressed && { backgroundColor: colors.quiet },
      ]}>
      <Svg width={TAB_ICON} height={TAB_ICON} viewBox="0 0 24 24" aria-hidden>
        <Path d={ICON[tab]} stroke={colors[color]} strokeWidth={selected ? 3 : 2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
      {showName ? (
        <AppText weight={selected ? 'black' : 'extraBold'} variant="label" color={color}>
          {name}
        </AppText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: 'center', justifyContent: 'center', gap: spacing.xxs, borderRadius: radii.chip },
});
