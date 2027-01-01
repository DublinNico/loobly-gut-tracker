import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAB_HEIGHT, TabButton, type TabName } from '@/components/TabButton';
import { colors, spacing } from '@/theme';

/** The four tabs, in order: the route file's name and what TalkBack calls it. */
const TABS: { name: string; title: TabName }[] = [
  { name: 'index', title: 'Today' },
  { name: 'history', title: 'History' },
  { name: 'medicines', title: 'Medicines' },
  { name: 'insights', title: 'Insights' },
];

/** The line along the top of the bar. */
const TOP_LINE = 2;
/** Half the 6dp between two tabs in the wireframe, on each side of a tab. */
const HALF_GAP = 3;

export default function TabLayout() {
  // Room for the phone's own navigation bar, so it never covers the tabs.
  const bottom = Math.max(useSafeAreaInsets().bottom, spacing.sm);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarItemStyle: { marginHorizontal: HALF_GAP },
        tabBarStyle: {
          height: TOP_LINE + spacing.sm + TAB_HEIGHT + bottom,
          paddingTop: spacing.sm,
          paddingBottom: bottom,
          paddingHorizontal: spacing.sm + spacing.xs - HALF_GAP,
          backgroundColor: colors.bg,
          borderTopWidth: TOP_LINE,
          borderTopColor: colors.track,
          elevation: 0, // Android's own shadow; the wireframe has only the line
        },
      }}>
      {TABS.map(({ name, title }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarButton: ({ onPress, onLongPress, 'aria-selected': selected }) => (
              <TabButton tab={title} selected={selected === true} onPress={onPress} onLongPress={onLongPress} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
