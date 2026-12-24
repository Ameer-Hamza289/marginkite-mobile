import { Card, Text, TextField } from '@/shared/ui';

import type { Product, Variant } from './api';
import { type Fields, isCounted, type Problems } from './edit';

type Props = {
  product: Product;
  variant: Variant;
  fields: Fields;
  problems?: Problems;
  disabled: boolean;
  onType: (typed: Partial<Fields>) => void;
};

/** Shopify's name for the only kind of a product that has no sizes or colours. */
const ONLY_KIND = 'Default Title';
export const nameOf = ({ title }: Variant) => (title === ONLY_KIND ? 'Price and stock' : title);

/** The price and the stock of one size or colour. */
export function VariantCard({ product, variant, fields, problems, disabled, onType }: Props) {
  const common = { editable: !disabled, keyboardType: 'decimal-pad' } as const;
  return (
    <Card title={nameOf(variant)}>
      {variant.sku ? <Text size="label" color="textMuted">{`SKU ${variant.sku}`}</Text> : null}
      {isCounted(product, variant) ? (
        <TextField
          {...common}
          testID={`stock-${variant.sku ?? variant.id}`}
          label="In stock"
          keyboardType="number-pad"
          value={fields.stock}
          onChangeText={(stock) => onType({ stock })}
          error={problems?.stock}
        />
      ) : (
        <Text size="label" color="textMuted">
          Shopify does not count this one.
        </Text>
      )}
      <TextField
        {...common}
        testID={`price-${variant.sku ?? variant.id}`}
        label="Price"
        value={fields.price}
        onChangeText={(price) => onType({ price })}
        error={problems?.price}
      />
      <TextField
        {...common}
        label="Price before the sale (optional)"
        value={fields.was}
        onChangeText={(was) => onType({ was })}
        error={problems?.was}
      />
    </Card>
  );
}
