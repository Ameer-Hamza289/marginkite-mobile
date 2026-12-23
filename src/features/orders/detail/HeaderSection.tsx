import { StyleSheet, Text, View } from 'react-native';

import { momentIn, money } from '@/shared/format';
import { fontSize, spacing, useColors } from '@/shared/theme';
import { Pill } from '@/shared/ui';

import { stages } from '../rules';
import type { OrderDetail } from './schemas';
import { Line } from './Section';

const stageName = (stage: string) => stages.find(({ id }) => id === stage)?.label ?? 'Open';

/** Only how it ended is coloured. Every other stage is simply where the order is. */
const tones: Record<string, 'brand' | 'danger'> = {
  delivered: 'brand',
  returned: 'danger',
  cancelled: 'danger',
};

/** Beyond this a seven-digit amount would break in the middle. It is large as it is. */
const LARGEST_AMOUNT = 2.5;

type Props = { order: OrderDetail; currency: string; timezone: string };

/** Which order this is, what it is worth and where it stands. */
export function HeaderSection({ order, currency, timezone }: Props) {
  const colors = useColors();
  const { name, createdAt, cancelled, total } = order.order;
  const stage = cancelled ? 'Cancelled' : stageName(order.stage);
  const placed = momentIn(timezone, new Date(createdAt), new Date());

  return (
    <View style={styles.header}>
      <View style={styles.row}>
        <Text accessibilityRole="header" style={[styles.name, { color: colors.text }]}>
          {name}
        </Text>
        <Text
          maxFontSizeMultiplier={LARGEST_AMOUNT}
          style={[styles.small, { color: colors.textMuted }]}
        >
          {'Total '}
          <Text style={[styles.total, { color: colors.text }]}>{money(total, currency)}</Text>
        </Text>
      </View>
      <View accessible accessibilityLabel={`${stage} · placed ${placed}`} style={styles.row}>
        <Pill text={stage} tone={tones[cancelled ? 'cancelled' : order.stage]} />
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
  name: { fontSize: fontSize.title, fontWeight: '700', fontVariant: ['tabular-nums'] },
  small: { fontSize: fontSize.label },
  total: { fontSize: fontSize.heading, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
