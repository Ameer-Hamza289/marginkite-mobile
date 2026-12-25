import type { ComponentProps } from 'react';

import { Card, Text, TextField } from '@/shared/ui';

import type { Fields, Problems } from './fields';

export type CardProps = {
  fields: Fields;
  problems: Problems;
  currency: string;
  /** While it is being sent, as what is typed then would be lost. */
  disabled: boolean;
  onChange: (part: Partial<Fields>) => void;
};
type TextName = { [K in keyof Fields]: Fields[K] extends string ? K : never }[keyof Fields];
type TypedProps = Omit<CardProps, 'currency'> & { name: TextName } & Pick<
    ComponentProps<typeof TextField>,
    'label' | 'keyboardType' | 'maxLength' | 'placeholder' | 'multiline'
  >;

/** One text field of the form, wired to what is typed. */
function Typed({ name, fields, problems, disabled, onChange, ...field }: TypedProps) {
  return (
    <TextField
      {...field}
      testID={`product-${name}`}
      editable={!disabled}
      value={fields[name]}
      onChangeText={(typed) => onChange({ [name]: typed })}
      error={problems[name]}
    />
  );
}

export function WhatItIs({ currency: _, ...card }: CardProps) {
  return (
    <Card title="Product" icon="pricetag-outline">
      <Typed {...card} name="title" label="Name" placeholder="Such as Pearl Ring" maxLength={255} />
      <Typed
        {...card}
        name="description"
        label="Description (optional)"
        multiline
        maxLength={20_000}
      />
      <Typed
        {...card}
        name="productType"
        label="Type (optional)"
        placeholder="Such as Rings"
        maxLength={255}
      />
      <Typed
        {...card}
        name="tags"
        label="Tags (optional)"
        placeholder="Such as gift, new"
        maxLength={500}
      />
    </Card>
  );
}

export function Prices({ currency, ...card }: CardProps) {
  return (
    <Card title="Price" icon="cash-outline">
      <Typed {...card} name="price" label={`Price (${currency})`} keyboardType="decimal-pad" />
      <Typed
        {...card}
        name="was"
        label="Price before the sale (optional)"
        keyboardType="decimal-pad"
      />
      <Typed {...card} name="cost" label="Costs you (optional)" keyboardType="decimal-pad" />
      <Text size="label" color="textMuted">
        Customers never see what it costs you. MarginKite works out your profit with it.
      </Text>
    </Card>
  );
}
