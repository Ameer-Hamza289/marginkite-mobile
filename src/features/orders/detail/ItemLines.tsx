import { StyleSheet, View } from 'react-native';

import { money } from '@/shared/format';
import { spacing } from '@/shared/theme';
import { ProductPicture, Text } from '@/shared/ui';

import type { OrderDetail } from './schemas';

type Line = OrderDetail['order']['lines'][number];

function ItemLine({ line, currency }: { line: Line; currency: string }) {
  const { qty, title, variant, price, image } = line;
  return (
    <View style={styles.line}>
      <ProductPicture url={image} />
      <View style={styles.words}>
        <Text>{`${qty}× ${title}${variant ? ` (${variant})` : ''}`}</Text>
        {typeof price === 'number' ? (
          <Text size="label" color="textMuted">
            {qty > 1 ? `${money(price, currency)} each` : money(price, currency)}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export function ItemLines({ lines, currency }: { lines: Line[]; currency: string }) {
  // Two lines can be the same product, and the list never reorders.
  return lines.map((line, index) => <ItemLine key={index} line={line} currency={currency} />);
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  words: { flex: 1 },
});
