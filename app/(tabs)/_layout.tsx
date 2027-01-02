import { Tabs } from 'expo-router';

import { TabButton, type TabName } from '@/components/TabButton';
import { useLanguage } from '@/hooks/useLanguage';
import { useTabBar } from '@/hooks/useTabBar';
import { useTheme } from '@/hooks/useTheme';

/** The four tabs, in order: the route file's name, and which tab it is. */
const TABS: { name: string; tab: TabName }[] = [
  { name: 'index', tab: 'today' },
  { name: 'history', tab: 'history' },
  { name: 'medicines', tab: 'medicines' },
  { name: 'insights', tab: 'insights' },
];

export default function TabLayout() {
  const { colors } = useTheme();
  const { t } = useLanguage();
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
      {TABS.map(({ name, tab }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title: t(`tabs.${tab}`),
            tabBarButton: ({ onPress, onLongPress, 'aria-selected': selected }) => (
              <TabButton
                tab={tab}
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
