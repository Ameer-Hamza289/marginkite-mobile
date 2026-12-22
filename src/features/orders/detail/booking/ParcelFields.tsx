import type { ComponentProps } from 'react';

import { TextField } from '@/shared/ui';

import { Line, Section } from '../Section';
import type { Fields, Problems } from './fields';

type TypedField = Exclude<keyof Fields, 'cityName'>;

const inputs: {
  name: TypedField;
  label: string;
  input?: Partial<ComponentProps<typeof TextField>>;
}[] = [
  { name: 'customerName', label: 'Customer name' },
  { name: 'customerPhone', label: 'Phone', input: { keyboardType: 'phone-pad' } },
  { name: 'deliveryAddress', label: 'Delivery address', input: { multiline: true } },
  { name: 'bookingWeight', label: 'Weight (kg)', input: { keyboardType: 'decimal-pad' } },
  { name: 'items', label: 'Pieces', input: { keyboardType: 'number-pad' } },
  { name: 'transactionNotes', label: 'Note for rider (optional)' },
];

type Props = {
  fields: Fields;
  problems: Problems;
  onChange: (name: TypedField, value: string) => void;
};

export function ParcelFields({ fields, problems, onChange }: Props) {
  return (
    <Section title="Parcel">
      <Line tone="muted">
        Changes here are for this parcel only. To correct the order itself, use Change address.
      </Line>
      {inputs.map(({ name, label, input }) => (
        <TextField
          key={name}
          {...input}
          label={label}
          value={fields[name]}
          onChangeText={(value) => onChange(name, value)}
          error={problems[name]}
        />
      ))}
    </Section>
  );
}
