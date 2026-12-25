import { memo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { radius, spacing } from '@/shared/theme';
import { Card, Pill, ProductPicture, Text, usePressFeedback } from '@/shared/ui';

import type { CostRow as Row } from './api';
import { costLine, nameOf, pricesOf, stateOf } from './words';

type Props = { row: Row; currency: string; onOpen: (key: string) => void };

/** What one product costs, sells for and leaves. */
export const CostRow = memo(function CostRow({ row, currency, onOpen }: Props) {
  const { fontScale } = useWindowDimensions();
  const { android_ripple, pressedStyle } = usePressFeedback(0.6);
  const name = nameOf(row);
  const price = pricesOf(row, currency);
  const cost = costLine(row, currency);
  const { text, tone } = stateOf(row);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[name, row.sku, price, cost, text].filter(Boolean).join(', ')}
      onPress={() => onOpen(row.key)}
      android_ripple={android_ripple}
      style={({ pressed }) => [styles.card, pressedStyle(pressed)]}
    >
      <Card>
        <View style={styles.row}>
          <ProductPicture url={row.image} />
          <View style={[styles.words, { flexBasis: 160 * fontScale }]}>
            <Text strong>{name}</Text>
            <Text size="label" color="textMuted">
              {[row.sku, price].filter(Boolean).join(' · ')}
            </Text>
            {cost ? <Text size="label">{cost}</Text> : null}
            <View style={styles.state}>
              <Pill text={text} tone={tone} />
            </View>
          </View>
        </View>
      </Card>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  // The shape of the card, which the ripple keeps to.
  card: { borderRadius: radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  words: { flexGrow: 1, flexShrink: 1, gap: spacing.xs },
  state: { flexDirection: 'row' },
});
