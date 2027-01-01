import { Tabs } from 'expo-router';

import { TabButton, type TabName } from '@/components/TabButton';
import { useTabBar } from '@/hooks/useTabBar';
import { useTheme } from '@/hooks/useTheme';

/** The four tabs, in order: the route file's name and the name shown. */
const TABS: { name: string; title: TabName }[] = [
  { name: 'index', title: 'Today' },
  { name: 'history', title: 'History' },
  { name: 'medicines', title: 'Medicines' },
  { name: 'insights', title: 'Insights' },
];

export default function TabLayout() {
  const { colors } = useTheme();
  const { height, padding, paddingBottom, tabHeight, showNames } = useTabBar();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.page },
        tabBarStyle: {
          height,
          paddingTop: padding,
          paddingBottom,
          paddingHorizontal: padding,
          borderTopWidth: 0,
          backgroundColor: colors.raised,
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
