import { memo } from 'react';

import { Card, Text, TextField } from '@/shared/ui';

import type { Product, Variant } from './api';
import { type FieldName, isCounted, type Problems, textOf, type Typed } from './edit';

type Props = {
  product: Product;
  variant: Variant;
  typed?: Typed[string];
  problems?: Problems;
  disabled: boolean;
  onType: (variant: Variant, name: FieldName, text: string) => void;
};

/** Shopify's name for the only kind of a product that has no sizes or colours. */
const ONLY_KIND = 'Default Title';
const isOnlyKind = ({ title }: Variant) => title === ONLY_KIND;

/** Says which size or colour it is, for a list of what is wrong. */
export const nameOf = (variant: Variant) =>
  isOnlyKind(variant) ? 'price and stock' : variant.title;

type FieldProps = Omit<Props, 'product'> & { name: FieldName; label: string };

function VariantField({ variant, typed, problems, disabled, onType, name, label }: FieldProps) {
  return (
    <TextField
      testID={`${name}-${variant.sku || variant.id}`}
      label={label}
      // Every size and colour has the same fields, so by itself a label would not say which it is.
      spokenLabel={isOnlyKind(variant) ? undefined : `${label}, ${variant.title}`}
      editable={!disabled}
      keyboardType={name === 'stock' ? 'number-pad' : 'decimal-pad'}
      value={textOf(variant, name, typed)}
      onChangeText={(text) => onType(variant, name, text)}
      error={problems?.[name]}
    />
  );
}

/** The price and the stock of one size or colour. A product can have a hundred, so each draws alone. */
export const VariantCard = memo(function VariantCard({ product, ...field }: Props) {
  const { variant } = field;
  const whyNoStock = product.tracked
    ? "It is not kept at your store's main location."
    : 'Shopify does not count this one.';
  return (
    <Card title={isOnlyKind(variant) ? 'Price and stock' : variant.title}>
      {variant.sku ? <Text size="label" color="textMuted">{`SKU ${variant.sku}`}</Text> : null}
      {isCounted(product, variant) ? (
        <VariantField {...field} name="stock" label="In stock" />
      ) : (
        <Text size="label" color="textMuted">
          {whyNoStock}
        </Text>
      )}
      <VariantField {...field} name="price" label="Price" />
      <VariantField {...field} name="was" label="Price before the sale (optional)" />
    </Card>
  );
});
