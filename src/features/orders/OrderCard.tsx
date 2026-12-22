import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { momentIn, money } from '@/shared/format';
import { fontSize, spacing, useColors } from '@/shared/theme';
import { Card } from '@/shared/ui';

import type { OrderRow } from './schemas';

type Props = { order: OrderRow; currency: string; timezone: string };

const riskWarnings: Record<string, string> = { high: 'High return risk', medium: 'Return risk' };

function OrderSummary({ order, currency, timezone }: Props) {
  const colors = useColors();
  const total = money(order.total, currency);
  const placed = momentIn(timezone, new Date(order.createdAt), new Date());
  const warnings = [
    ...order.flags.map((flag) => flag.text),
    riskWarnings[order.risk?.level ?? ''],
  ].filter((text): text is string => Boolean(text));
  const who = [order.customer, order.city].filter(Boolean).join(', ');
  const spoken = [
    `Order ${order.name}`,
    who,
    total,
    order.payment,
    order.items,
    placed,
    ...warnings,
  ];

  return (
    <Card>
      <View accessible accessibilityLabel={spoken.filter(Boolean).join(', ')} style={styles.body}>
        <View style={styles.top}>
          <Text style={[styles.name, { color: colors.text }]}>{order.name}</Text>
          <Text style={[styles.total, { color: colors.text }]}>{total}</Text>
        </View>
        <Text style={[styles.line, { color: colors.text }]}>{who}</Text>
        <Text style={[styles.small, { color: colors.textMuted }]}>{order.items}</Text>
        <Text style={[styles.small, { color: colors.textMuted }]}>
          {`${order.payment} · ${placed}`}
        </Text>
        {warnings.map((warning) => (
          // The words carry the meaning; the colour only draws the eye.
          <Text key={warning} style={[styles.small, { color: colors.danger }]}>
            {warning}
          </Text>
        ))}
      </View>
    </Card>
  );
}

// Typing in the search box must not redraw every card.
export const OrderCard = memo(OrderSummary);

const styles = StyleSheet.create({
  body: { gap: spacing.xs },
  top: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.sm },
  name: { fontSize: fontSize.body, fontWeight: '600' },
  total: { fontSize: fontSize.body, fontWeight: '600', fontVariant: ['tabular-nums'] },
  line: { fontSize: fontSize.body },
  small: { fontSize: fontSize.label },
});
