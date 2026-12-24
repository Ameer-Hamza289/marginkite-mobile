import type { ComponentProps } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { spacing } from '@/shared/theme';

import { TextField } from '@/shared/ui';

import { Line, Section } from '../Section';
import type { Fields, Problems } from './fields';

type TypedField = Exclude<keyof Fields, 'cityName'>;

type Input = {
  name: TypedField;
  label: string;
  input?: Partial<ComponentProps<typeof TextField>>;
};

/** The fields from top to bottom; two short ones share a line. */
const lines: Input[][] = [
  [{ name: 'customerName', label: 'Customer name' }],
  [{ name: 'customerPhone', label: 'Phone', input: { keyboardType: 'phone-pad' } }],
  [{ name: 'deliveryAddress', label: 'Delivery address', input: { multiline: true } }],
  [
    { name: 'bookingWeight', label: 'Weight (kg)', input: { keyboardType: 'decimal-pad' } },
    { name: 'items', label: 'Pieces', input: { keyboardType: 'number-pad' } },
  ],
  [{ name: 'transactionNotes', label: 'Note for rider (optional)' }],
];

type Props = {
  fields: Fields;
  problems: Problems;
  onChange: (name: TypedField, value: string) => void;
};

export function ParcelFields({ fields, problems, onChange }: Props) {
  const { fontScale } = useWindowDimensions();
  return (
    <Section title="Parcel" icon="cube-outline">
      <Line tone="muted">
        Changes here are for this parcel only. To correct the order itself, use Change address.
      </Line>
      {lines.map((inputs) => (
        <View key={inputs[0]?.name} style={styles.line}>
          {inputs.map(({ name, label, input }) => (
            <View key={name} style={[styles.cell, { flexBasis: 120 * fontScale }]}>
              <TextField
                {...input}
                label={label}
                value={fields[name]}
                onChangeText={(value) => onChange(name, value)}
                error={problems[name]}
              />
            </View>
          ))}
        </View>
      ))}
    </Section>
  );
}

const styles = StyleSheet.create({
  // Wraps at a large font size.
  line: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  cell: { flexGrow: 1, flexShrink: 1 },
});
