import { memo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { momentIn, money } from '@/shared/format';
import { iconSize, radius, spacing, useColors } from '@/shared/theme';
import { Card, Icon, Pill, ProductPicture, Text, usePressFeedback } from '@/shared/ui';

import { stageName, stageTone, warningsOf } from './rules';
import type { OrderRow } from './schemas';

type Props = {
  order: OrderRow;
  currency: string;
  timezone: string;
  onOpen: (gid: string) => void;
};

function Warning({ children }: { children: string }) {
  const colors = useColors();
  return (
    <View style={styles.warning}>
      <Icon name="alert-circle" size={iconSize.sm} color={colors.danger} />
      <Text size="label" color="danger" style={styles.fill}>
        {children}
      </Text>
    </View>
  );
}

function Amount({ total, payment }: { total: string; payment: string }) {
  return (
    <View style={styles.amount}>
      <Text strong>{total}</Text>
      <Text size="label" color="textMuted">
        {payment}
      </Text>
    </View>
  );
}

/**
 * Wraps, so with large text the amount moves below the name instead of squeezing it. Long text is cut
 * short to keep rows the same rhythm; the row's spoken label still says them in full.
 */
function Heading({ order, total }: { order: OrderRow; total: string }) {
  const { fontScale } = useWindowDimensions();
  return (
    <View style={styles.top}>
      <ProductPicture url={order.image} />
      <View style={[styles.who, { flexBasis: 100 * fontScale }]}>
        <Text strong numberOfLines={2}>
          {order.customer || 'No name'}
        </Text>
        <Text size="label" color="textMuted" numberOfLines={1}>
          {[order.name, order.city].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <Amount total={total} payment={order.payment} />
    </View>
  );
}

function OrderSummary({ order, currency, timezone, onOpen }: Props) {
  const total = money(order.total, currency);
  const placed = momentIn(timezone, new Date(order.createdAt), new Date());
  const warnings = warningsOf(order);
  const stage = stageName(order.stage);
  const who = [order.customer, order.city].filter(Boolean).join(', ');
  // What an owner looks for first, then what can wait.
  const facts = [who, total, order.payment, stage, `placed ${placed}`, ...warnings, order.items];
  const spoken = [`Order ${order.name}`, ...facts].filter(Boolean).join(', ');
  const { android_ripple, pressedStyle } = usePressFeedback();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      onPress={() => onOpen(order.gid)}
      android_ripple={android_ripple}
      style={({ pressed }) => [styles.press, pressedStyle(pressed)]}
    >
      <Card>
        <Heading order={order} total={total} />
        <Text size="label" numberOfLines={2}>
          {order.items}
        </Text>
        {warnings.map((warning) => (
          <Warning key={warning}>{warning}</Warning>
        ))}
        <View style={styles.bottom}>
          <Pill text={stage} tone={stageTone(order.stage)} />
          <Text size="label" color="textMuted">
            {placed}
          </Text>
        </View>
      </Card>
    </Pressable>
  );
}

// Typing in the search box must not redraw every card.
export const OrderCard = memo(OrderSummary);

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // The card's own corners, so that Android's ripple keeps to them.
  press: { borderRadius: radius.lg, overflow: 'hidden' },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md },
  who: { flexGrow: 100, flexShrink: 1 },
  // Takes the whole line, and so stays at the right, only when it is alone on it.
  amount: { flexGrow: 1, alignItems: 'flex-end' },
  warning: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  bottom: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
});
