import { Tabs } from 'expo-router';

import { TabButton, type TabName } from '@/components/TabButton';
import { BAR_PADDING, BAR_SIDE, useTabBar } from '@/hooks/useTabBar';
import { useTheme } from '@/hooks/useTheme';
import { edge, radii } from '@/theme';

/** The four tabs, in order: the route file's name and the name shown. */
const TABS: { name: string; title: TabName }[] = [
  { name: 'index', title: 'Today' },
  { name: 'history', title: 'History' },
  { name: 'medicines', title: 'Medicines' },
  { name: 'insights', title: 'Insights' },
];

export default function TabLayout() {
  const { colors } = useTheme();
  const { bottom, height, tabHeight, showNames } = useTabBar();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.page },
        // A floating card. Each screen leaves room for it (useTabBar's `space`).
        tabBarStyle: {
          position: 'absolute',
          bottom,
          height,
          marginHorizontal: BAR_SIDE,
          paddingTop: BAR_PADDING,
          paddingBottom: BAR_PADDING,
          paddingHorizontal: BAR_PADDING,
          borderRadius: radii.tabBar,
          borderWidth: edge.card,
          borderTopWidth: edge.card, // the navigator's own hairline would win otherwise
          borderColor: colors.cardEdge,
          backgroundColor: colors.card,
          elevation: 0, // no shadow
        },
      }}>
      {TABS.map(({ name, title }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarButton: ({ onPress, onLongPress, 'aria-selected': selected }) => (
              <TabButton
                tab={title}
                selected={selected === true}
                height={tabHeight}
                showName={showNames}
                onPress={onPress}
                onLongPress={onLongPress}
              />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
