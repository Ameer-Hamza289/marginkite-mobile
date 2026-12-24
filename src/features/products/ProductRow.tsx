import { memo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { spacing } from '@/shared/theme';
import { Card, Pill, ProductPicture, Text } from '@/shared/ui';

import type { ListedProduct } from './api';
import { isLow, priceOf, statusOf, stockOf } from './words';

type Props = { product: ListedProduct; currency: string; onOpen: (id: string) => void };

/** One product of the list, which opens it. */
export const ProductRow = memo(function ProductRow({ product, currency, onOpen }: Props) {
  const { fontScale } = useWindowDimensions();
  const { title, image, status, numericId } = product;
  const price = priceOf(product, currency);
  const stock = stockOf(product);
  const { text, tone } = statusOf(status);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, price, stock, text].join(', ')}
      onPress={() => onOpen(numericId)}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Card>
        <View style={styles.row}>
          <ProductPicture url={image} />
          {/* Wraps, so with large text the words move below the picture instead of being squeezed. */}
          <View style={[styles.words, { flexBasis: 160 * fontScale }]}>
            <Text strong>{title}</Text>
            <Text strong>{price}</Text>
            <View style={styles.state}>
              <Text size="label" color={isLow(product) ? 'danger' : 'textMuted'}>
                {stock}
              </Text>
              <Pill text={text} tone={tone} />
            </View>
          </View>
        </View>
      </Card>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  words: { flexGrow: 1, flexShrink: 1, gap: spacing.xs },
  state: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  pressed: { opacity: 0.6 },
});
