import { Tabs } from 'expo-router/js-tabs';

import { useColors } from '@/shared/theme';

export default function TabsLayout() {
  const colors = useColors();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.textMuted,
        // Real icons come with the design system; this hides the "missing icon" placeholder until then.
        tabBarIcon: () => null,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarButtonTestID: 'tab-home' }} />
      <Tabs.Screen name="orders" options={{ title: 'Orders', tabBarButtonTestID: 'tab-orders' }} />
      <Tabs.Screen
        name="account"
        options={{ title: 'Account', tabBarButtonTestID: 'tab-account' }}
      />
    </Tabs>
  );
}
