import { FieldRows, type FieldLines } from '../FieldRows';
import type { LabelFields, LabelProblems } from './fields';

/** The address in parts, as carriers abroad need it. */
const lines: FieldLines<keyof LabelFields> = [
  [{ name: 'customerName', label: 'Customer name' }],
  [{ name: 'customerPhone', label: 'Phone (optional)', input: { keyboardType: 'phone-pad' } }],
  [{ name: 'street1', label: 'Street address' }],
  [{ name: 'street2', label: 'Apartment, suite (optional)' }],
  [
    { name: 'cityName', label: 'City' },
    { name: 'state', label: 'State or province' },
  ],
  [
    { name: 'zip', label: 'Postal code', input: { autoCapitalize: 'characters' } },
    {
      name: 'country',
      label: 'Country (2 letters)',
      input: { autoCapitalize: 'characters', autoCorrect: false, maxLength: 2 },
    },
  ],
  [
    { name: 'bookingWeight', label: 'Weight (kg)', input: { keyboardType: 'decimal-pad' } },
    { name: 'items', label: 'Pieces', input: { keyboardType: 'number-pad' } },
  ],
];

type Props = {
  fields: LabelFields;
  problems: LabelProblems;
  onChange: (name: keyof LabelFields, value: string) => void;
};

export const LabelFieldRows = (props: Props) => <FieldRows lines={lines} {...props} />;
