import { StyleSheet, Text, View } from 'react-native';

import { momentIn, money } from '@/shared/format';
import { fontSize, spacing, useColors } from '@/shared/theme';
import { Pill } from '@/shared/ui';

import { stages } from '../rules';
import type { OrderDetail } from './schemas';
import { Line } from './Section';

const stageName = (stage: string) => stages.find(({ id }) => id === stage)?.label ?? 'Open';

type Props = { order: OrderDetail; currency: string; timezone: string };

/** Which order this is, what it is worth and where it stands. */
export function HeaderSection({ order, currency, timezone }: Props) {
  const colors = useColors();
  const { name, createdAt, cancelled, total } = order.order;
  const stage = cancelled ? 'Cancelled' : stageName(order.stage);
  const placed = momentIn(timezone, new Date(createdAt), new Date());
  const title = [styles.title, { color: colors.text }];

  return (
    <View style={styles.header}>
      <View style={styles.row}>
        <Text accessibilityRole="header" style={title}>
          {name}
        </Text>
        <Text style={title}>{money(total, currency)}</Text>
      </View>
      <View accessible accessibilityLabel={`${stage} · placed ${placed}`} style={styles.row}>
        <Pill text={stage} tone={cancelled ? 'danger' : 'brand'} />
        <Line tone="muted">{`Placed ${placed}`}</Line>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm, paddingBottom: spacing.xs },
  // Wraps at a large font size.
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: { fontSize: fontSize.title, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
