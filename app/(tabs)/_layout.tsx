import { Tabs } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ColorValue } from 'react-native';

import { colors, fonts, typeScale } from '@/theme';

type TabIconProps = {
  name: SymbolViewProps['name'];
  color: ColorValue;
};

function TabIcon({ name, color }: TabIconProps) {
  return <SymbolView name={name} tintColor={color} size={26} />;
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.olive,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
        },
        tabBarLabelStyle: { fontFamily: fonts.extraBold, ...typeScale.tiny },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Today',
          tabBarIcon: ({ color }) => <TabIcon name={{ ios: 'sun.max', android: 'today', web: 'today' }} color={color} />,
        }}
      />
      <Tabs.Screen
        name="log"
        options={{
          title: 'Log',
          tabBarIcon: ({ color }) => <TabIcon name={{ ios: 'square.and.pencil', android: 'edit_note', web: 'edit_note' }} color={color} />,
        }}
      />
      <Tabs.Screen
        name="medicines"
        options={{
          title: 'Medicines',
          tabBarActiveTintColor: colors.berry,
          tabBarIcon: ({ color }) => <TabIcon name={{ ios: 'pills', android: 'medication', web: 'medication' }} color={color} />,
        }}
      />
      <Tabs.Screen
        name="insights"
        options={{
          title: 'Insights',
          tabBarIcon: ({ color }) => <TabIcon name={{ ios: 'chart.bar', android: 'insights', web: 'insights' }} color={color} />,
        }}
      />
    </Tabs>
  );
}
