import { useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';

import { spacing } from '@/shared/theme';
import { Button, Card, ErrorText, ProductPicture, Text, TextField, useAnnounce } from '@/shared/ui';

import {
  findProducts,
  isShort,
  type Line,
  MOST_LINES,
  MOST_OF_ONE,
  type Product,
  withQuantity,
} from './products';
import { OfferRow } from './OfferRow';

type InWords = (amount: number) => string;
type Props = {
  products: Product[];
  lines: Line[];
  problem?: string;
  inWords: InWords;
  onChange: (lines: Line[]) => void;
};

const inStock = ({ stock }: Product) => (stock === null ? null : `${stock} in stock`);

function OrderedProduct({
  line,
  inWords,
  onQuantity,
}: {
  line: Line;
  inWords: InWords;
  onQuantity: (quantity: number) => void;
}) {
  const { product, quantity } = line;
  const { title, price } = product;
  return (
    <View style={styles.line}>
      <View style={styles.product}>
        <ProductPicture url={product.image} />
        <View style={styles.words}>
          <Text strong>{title}</Text>
          <Text size="label" color={isShort(line) ? 'danger' : 'textMuted'}>
            {[`${inWords(price)} each`, inStock(product)].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </View>
      <View style={styles.quantity}>
        <Button
          label={quantity > 1 ? '−' : 'Remove'}
          accessibilityLabel={quantity > 1 ? `One less of ${title}` : `Remove ${title}`}
          variant="secondary"
          onPress={() => onQuantity(quantity - 1)}
        />
        <Text strong accessibilityLabel={`${quantity} of ${title}`} style={styles.count}>
          {quantity}
        </Text>
        <Button
          label="+"
          accessibilityLabel={`One more of ${title}`}
          variant="secondary"
          disabled={quantity >= MOST_OF_ONE}
          onPress={() => onQuantity(quantity + 1)}
        />
        <Text strong style={styles.sum}>
          {inWords(price * quantity)}
        </Text>
      </View>
    </View>
  );
}

function ProductSearch({
  products,
  inWords,
  onPick,
}: Pick<Props, 'products' | 'inWords'> & { onPick: (product: Product) => void }) {
  const [typed, setTyped] = useState('');
  const found = findProducts(products, typed);
  const nothing =
    typed.trim() && !found.length ? `No product matches "${typed.trim()}"` : undefined;
  useAnnounce(nothing ?? (found.length ? `Products found: ${found.length}` : undefined));

  const pick = (product: Product) => {
    onPick(product);
    setTyped('');
    // The search has done its job; without the keyboard the order and its bar stay in sight.
    Keyboard.dismiss();
  };
  return (
    <>
      <TextField
        icon="search"
        testID="new-order-product"
        label="Add a product"
        placeholder="Name or SKU"
        autoCorrect={false}
        value={typed}
        onChangeText={setTyped}
      />
      {nothing ? <Text color="textMuted">{nothing}</Text> : null}
      {found.map((product) => (
        <OfferRow
          icon="add-circle-outline"
          key={product.variantId}
          label={product.title}
          accessibilityLabel={`Add ${product.title}`}
          onPress={() => pick(product)}
          after={
            <Text size="label" color="textMuted">
              {[inWords(product.price), inStock(product)].filter(Boolean).join(' · ')}
            </Text>
          }
        />
      ))}
    </>
  );
}

/** What the customer wants, and how many of each. */
export function ProductsCard({ products, lines, problem, inWords, onChange }: Props) {
  const add = (product: Product) => {
    const line = lines.find((one) => one.product.variantId === product.variantId);
    onChange(withQuantity(lines, product, (line?.quantity ?? 0) + 1));
  };

  return (
    <Card title="Products" icon="bag-handle-outline">
      {lines.map((line) => (
        <OrderedProduct
          key={line.product.variantId}
          line={line}
          inWords={inWords}
          onQuantity={(quantity) => onChange(withQuantity(lines, line.product, quantity))}
        />
      ))}
      {products.length === 0 ? (
        <Text color="textMuted">There are no active products in Shopify.</Text>
      ) : null}
      {lines.length < MOST_LINES ? (
        <ProductSearch products={products} inWords={inWords} onPick={add} />
      ) : (
        <Text color="textMuted">{`One order takes ${MOST_LINES} products at most.`}</Text>
      )}
      <ErrorText message={problem} />
    </Card>
  );
}

const styles = StyleSheet.create({
  line: { gap: spacing.sm },
  product: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  words: { flex: 1 },
  // Wraps, so that a long amount at a large font size moves to its own line.
  quantity: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md },
  count: { minWidth: spacing.xl, textAlign: 'center', fontVariant: ['tabular-nums'] },
  sum: { marginLeft: 'auto', fontVariant: ['tabular-nums'] },
});
