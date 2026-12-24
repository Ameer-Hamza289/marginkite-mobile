import { useRouter } from 'expo-router';

import { iconSize, useColors } from '@/shared/theme';
import { Card, Icon, ListRow } from '@/shared/ui';

import { useSheetCouriers } from './useSheetCouriers';

/** The way to the load sheet, for stores whose courier has one. */
export function PickupCard() {
  const router = useRouter();
  const colors = useColors();
  if (!useSheetCouriers().length) return null;

  return (
    <Card>
      <ListRow
        label="Load sheet for the rider"
        onPress={() => router.push('/load-sheet')}
        before={<Icon name="clipboard-outline" size={iconSize.md} color={colors.brand} />}
        after={<Icon name="chevron-forward" size={iconSize.sm} color={colors.textMuted} />}
      />
    </Card>
  );
}
