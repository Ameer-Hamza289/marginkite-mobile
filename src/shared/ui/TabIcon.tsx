import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

type IconName = ComponentProps<typeof Ionicons>['name'];

type Props = { name: IconName; size: number; color: ComponentProps<typeof Ionicons>['color'] };

/** A tab bar picture. It is decoration: the tab's own label is what a screen reader says. */
export function TabIcon({ name, size, color }: Props) {
  return (
    <Ionicons
      name={name}
      size={size}
      color={color}
      testID={`tab-icon-${name}`}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
