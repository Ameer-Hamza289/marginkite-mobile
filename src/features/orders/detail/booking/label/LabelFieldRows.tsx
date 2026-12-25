import { FieldRows, type FieldLines } from '../FieldRows';
import { countryName } from './countries';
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

/** Once two letters are typed, the country they stand for, so that a wrong code shows before prices. */
function notesOf({ country }: LabelFields) {
  const name = country.trim().length === 2 ? countryName(country.trim()) : undefined;
  return { country: name };
}

export const LabelFieldRows = (props: Props) => (
  <FieldRows lines={lines} notes={notesOf(props.fields)} {...props} />
);
