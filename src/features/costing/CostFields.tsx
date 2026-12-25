import type { ComponentProps } from 'react';

import { Card, ChoiceList, SwitchRow, Text, TextField } from '@/shared/ui';

import type { Costing, CostRow } from './api';
import { type Fields, pricesOf, type Problems, shortfallOf, withCategory } from './fields';
import { belowCost } from './priceWords';
import { categoryOf } from './price';

export type FormProps = {
  row: CostRow;
  costing: Costing;
  fields: Fields;
  problems: Problems;
  onChange: (part: Partial<Fields>) => void;
};

type AmountProps = Pick<ComponentProps<typeof TextField>, 'label' | 'placeholder' | 'error'> & {
  name: string;
  value: string;
  onType: (typed: string) => void;
};

/** An amount of money, or a factor. */
export const AmountField = ({ name, onType, ...field }: AmountProps) => (
  <TextField {...field} testID={`cost-${name}`} keyboardType="decimal-pad" onChangeText={onType} />
);

/** What every store has, besides what it pays for the product. */
export const usualAmounts = [
  { name: 'packaging', label: 'Packaging' },
  { name: 'shipping', label: 'Shipping' },
] as const;

/** Which kind of product it is, where its SKU does not say so. */
export function Kind({ row, costing, fields, problems, onChange }: FormProps) {
  const { categories } = costing.rules;
  if (row.sku && categoryOf({ sku: row.sku }, costing.rules)) return null;
  const choose = (prefix: string) => {
    const category = categories.find((one) => one.prefix === prefix);
    if (category) onChange(withCategory(fields, category, row, costing));
  };
  return (
    <Card title="Kind of product" icon="pricetag-outline">
      <Text size="label" color="textMuted">
        Fills in the usual costs of its kind.
      </Text>
      <ChoiceList
        choices={categories.map(({ prefix, label }) => ({ id: prefix, name: label }))}
        chosen={fields.category}
        onChoose={choose}
      />
      {row.sku ? null : (
        <>
          <TextField
            label="SKU"
            testID="cost-sku"
            value={fields.sku}
            error={problems.sku}
            onChangeText={(sku) => onChange({ sku })}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={40}
          />
          <Text size="label" color="textMuted">
            Shopify gives this SKU to the product.
          </Text>
        </>
      )}
    </Card>
  );
}

export function CostAmounts({ costing, fields, problems, onChange }: FormProps) {
  return (
    <Card title="What it costs you" icon="wallet-outline">
      <AmountField
        name="purchase"
        label="You pay for one"
        value={fields.purchase}
        error={problems.purchase}
        onType={(purchase) => onChange({ purchase })}
      />
      {usualAmounts.map(({ name, label }) => (
        <AmountField
          key={name}
          name={name}
          label={label}
          value={fields[name]}
          error={problems[name]}
          onType={(typed) => onChange({ [name]: typed })}
        />
      ))}
      {costing.rules.costFields.map(({ key, label }) => (
        <AmountField
          key={key}
          name={key}
          label={label}
          value={fields.extras[key] ?? ''}
          error={problems[key]}
          onType={(typed) => onChange({ extras: { ...fields.extras, [key]: typed } })}
        />
      ))}
      <AmountField
        name="markup"
        label="Own markup (optional)"
        placeholder="By your rules"
        value={fields.markup}
        error={problems.markup}
        onType={(markup) => onChange({ markup })}
      />
      <TextField
        label="Note (optional)"
        placeholder="Such as the supplier"
        value={fields.note}
        onChangeText={(note) => onChange({ note })}
        maxLength={300}
      />
    </Card>
  );
}

function BelowCost({ shortfall, currency }: { shortfall?: number; currency: string }) {
  if (!shortfall) return null;
  return (
    <Text size="label" color="danger">
      {belowCost(shortfall, currency)}
    </Text>
  );
}

/** Off unless asked for: this is the price customers pay. */
export function ShopifyPrice(props: FormProps & { currency: string }) {
  const { row, costing, fields, problems, onChange, currency } = props;
  if (!row.inShopify) {
    return (
      <Text size="label" color="textMuted">
        No product in Shopify has this SKU, so the cost is only kept here.
      </Text>
    );
  }
  const { price, compareAt } = pricesOf(fields, costing);
  return (
    <Card title="In Shopify" icon="storefront-outline">
      <SwitchRow
        label="Also change the price"
        value={fields.setsPrice}
        onChange={(setsPrice) => onChange({ setsPrice })}
      />
      {fields.setsPrice ? (
        <>
          <AmountField
            name="price"
            label="Price"
            value={price}
            error={problems.price}
            onType={(typed) => onChange({ price: typed })}
          />
          <BelowCost shortfall={shortfallOf(fields, costing)} currency={currency} />
          <AmountField
            name="compareAt"
            label="Price before the sale (optional)"
            value={compareAt}
            error={problems.compareAt}
            onType={(typed) => onChange({ compareAt: typed })}
          />
        </>
      ) : null}
      <Text size="label" color="textMuted">
        {fields.setsPrice && row.variants.length > 1
          ? `All ${row.variants.length} variants get this price.`
          : 'Shopify is always told the total cost, for its profit reports.'}
      </Text>
    </Card>
  );
}
