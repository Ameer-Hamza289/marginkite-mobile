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

const tab = (id: string, title: string, tabBarIcon: ReturnType<typeof icon>, isOpen = true) => ({
  title,
  tabBarIcon,
  tabBarButtonTestID: `tab-${id}`,
  // Null takes the tab out of the bar.
  href: isOpen ? undefined : null,
});

export default function TabsLayout() {
  const colors = useColors();
  const hasOrders = useMayOpen('orders');
  const hasBusiness = useMayOpen('figures', 'stock');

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
      <Tabs.Screen name="index" options={tab('home', 'Home', icon('home', 'home-outline'))} />
      <Tabs.Screen
        name="orders"
        options={tab('orders', 'Orders', icon('receipt', 'receipt-outline'), hasOrders)}
      />
      <Tabs.Screen
        name="business"
        options={tab('business', 'Business', icon('briefcase', 'briefcase-outline'), hasBusiness)}
      />
      <Tabs.Screen
        name="account"
        options={tab('account', 'Account', icon('person-circle', 'person-circle-outline'))}
      />
    </Tabs>
  );
}
