import type { ComponentProps } from 'react';

import { Icon } from './Icon';

type Props = Required<Pick<ComponentProps<typeof Icon>, 'name' | 'size' | 'color'>>;

/** A tab bar picture. The tab's own label is what a screen reader says. */
export function TabIcon(props: Props) {
  return <Icon {...props} testID={`tab-icon-${props.name}`} />;
}
