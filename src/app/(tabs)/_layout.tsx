import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { useMayOpen } from '@/features/auth';
import { fontFamily, useColors } from '@/shared/theme';
import { TabIcon } from '@/shared/ui';

type IconName = ComponentProps<typeof TabIcon>['name'];
type IconProps = { focused: boolean; size: number; color: ColorValue };

// Filled for the open tab, outline for the others, so colour is not the only difference.
const icon = (filled: IconName, outline: IconName) =>
  function renderIcon({ focused, size, color }: IconProps) {
    // The navigator types colours more widely than the icon font; ours are plain strings.
    return <TabIcon name={focused ? filled : outline} size={size} color={color as string} />;
  };

export default function TabsLayout() {
  const colors = useColors();
  const hasOrders = useMayOpen('orders');

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // The bar keeps its height, so larger labels would be cut off. The icons say the same.
        tabBarAllowFontScaling: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontFamily, fontWeight: '600' },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarButtonTestID: 'tab-home',
          tabBarIcon: icon('home', 'home-outline'),
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: 'Orders',
          // Null takes the tab out of the bar.
          href: hasOrders ? undefined : null,
          tabBarButtonTestID: 'tab-orders',
          tabBarIcon: icon('receipt', 'receipt-outline'),
        }}
      />
      <Tabs.Screen
        name="business"
        options={{
          title: 'Business',
          tabBarButtonTestID: 'tab-business',
          tabBarIcon: icon('briefcase', 'briefcase-outline'),
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Account',
          tabBarButtonTestID: 'tab-account',
          tabBarIcon: icon('person-circle', 'person-circle-outline'),
        }}
      />
    </Tabs>
  );
}
