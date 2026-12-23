import { StyleSheet, View } from 'react-native';

import { momentIn, money } from '@/shared/format';
import { spacing } from '@/shared/theme';
import { Card, Pill, Text } from '@/shared/ui';

import { stageName, stageTone } from '../rules';
import type { OrderDetail } from './schemas';
import { StageProgress } from './StageProgress';

/** Beyond this a seven-digit amount would break in the middle. It is large as it is. */
const LARGEST_AMOUNT = 1.8;

type Props = { order: OrderDetail; currency: string; timezone: string };

/** Which order this is, what it is worth and where it stands. */
export function HeaderSection({ order, currency, timezone }: Props) {
  const { name, createdAt, cancelled, total } = order.order;
  const stage = cancelled ? 'cancelled' : order.stage;
  const placed = momentIn(timezone, new Date(createdAt), new Date());

  return (
    <Card tone="ink">
      <View>
        <Text accessibilityRole="header" size="heading">
          {name}
        </Text>
        <Text
          accessibilityLabel={`Total ${money(total, currency)}`}
          size="display"
          maxFontSizeMultiplier={LARGEST_AMOUNT}
        >
          {money(total, currency)}
        </Text>
      </View>
      <View
        accessible
        accessibilityLabel={`${stageName(stage)} · placed ${placed}`}
        style={styles.row}
      >
        <Pill text={stageName(stage)} tone={stageTone(stage)} />
        <Text size="label" color="textMuted">
          {`Placed ${placed}`}
        </Text>
      </View>
      <StageProgress stage={stage} />
    </Card>
  );
}

const styles = StyleSheet.create({
  // Wraps at a large font size.
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
});
