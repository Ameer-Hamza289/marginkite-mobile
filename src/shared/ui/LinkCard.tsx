import type { ComponentProps } from 'react';

import { iconSize, useColors } from '@/shared/theme';

import { Card } from './Card';
import { Icon } from './Icon';
import { ListRow } from './ListRow';

type Props = { label: string; icon: ComponentProps<typeof Icon>['name']; onPress: () => void };

/** A card that is only the way to another page. */
export function LinkCard({ label, icon, onPress }: Props) {
  const colors = useColors();
  return (
    <Card>
      <ListRow
        label={label}
        onPress={onPress}
        before={<Icon name={icon} size={iconSize.md} color={colors.brand} />}
        after={<Icon name="chevron-forward" size={iconSize.sm} color={colors.textMuted} />}
      />
    </Card>
  );
}
