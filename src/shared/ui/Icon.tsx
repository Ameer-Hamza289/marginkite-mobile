import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

export type IconName = ComponentProps<typeof Ionicons>['name'];

type Props = Pick<ComponentProps<typeof Ionicons>, 'name' | 'size' | 'color' | 'testID'>;

/** A picture beside words that say the same, so a screen reader skips it. */
export function Icon(props: Props) {
  return <Ionicons {...props} accessibilityElementsHidden importantForAccessibility="no" />;
}
