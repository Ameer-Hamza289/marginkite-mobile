import { FieldRows, type FieldLines } from './FieldRows';
import type { Fields, Problems } from './fields';

type TypedField = Exclude<keyof Fields, 'cityName'>;

const lines: FieldLines<TypedField> = [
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

export const ParcelFields = (props: Props) => <FieldRows lines={lines} {...props} />;
