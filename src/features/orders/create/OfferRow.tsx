import type { ComponentProps } from 'react';

import { iconSize, useColors } from '@/shared/theme';
import { Icon, type IconName, ListRow } from '@/shared/ui';

type Props = Omit<ComponentProps<typeof ListRow>, 'before'> & { icon: IconName };

/** Something to pick below the field it belongs to. The icon tells it from plain words. */
export function OfferRow({ icon, ...row }: Props) {
  const colors = useColors();
  return <ListRow {...row} before={<Icon name={icon} size={iconSize.md} color={colors.brand} />} />;
}
