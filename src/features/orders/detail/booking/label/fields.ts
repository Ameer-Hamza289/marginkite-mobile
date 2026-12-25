import type { BookingDraft } from '../schemas';
import { countryName } from './countries';

/** What a person can change before buying a label, as typed. The address is in parts, as carriers need it. */
export type LabelFields = {
  customerName: string;
  customerPhone: string;
  street1: string;
  street2: string;
  cityName: string;
  state: string;
  zip: string;
  country: string;
  bookingWeight: string;
  items: string;
};

export type LabelProblems = Partial<Record<keyof LabelFields, string>>;

export function labelFieldsOf(payload: NonNullable<BookingDraft['payload']>): LabelFields {
  return {
    customerName: payload.customerName ?? '',
    customerPhone: payload.customerPhone ?? '',
    street1: payload.street1 ?? '',
    street2: payload.street2 ?? '',
    cityName: payload.cityName ?? '',
    state: payload.state ?? '',
    zip: payload.zip ?? '',
    country: payload.country ?? '',
    bookingWeight: String(payload.bookingWeight),
    items: String(payload.items),
  };
}

const required: LabelProblems = {
  customerName: "Enter the customer's name",
  street1: 'Enter the street address',
  cityName: 'Enter the city',
};

const optional = {
  customerPhone: 'phone number',
  street2: 'apartment or suite',
  state: 'state or province',
  zip: 'postal code',
} as const;

/**
 * The server takes an empty field for one that was not changed, and would put the old text on the label.
 */
function emptiedFields(fields: LabelFields, prepared: LabelFields): LabelProblems {
  const problems: LabelProblems = {};
  for (const [name, words] of Object.entries(optional) as [keyof typeof optional, string][]) {
    if (!fields[name] && prepared[name].trim()) {
      problems[name] = `The ${words} cannot be emptied here. Change it in Shopify`;
    }
  }
  return problems;
}

/** Catches slips before the carriers are asked. The server and the carriers check the rest. */
function problemsOf(fields: LabelFields, prepared: LabelFields): LabelProblems {
  const problems = emptiedFields(fields, prepared);
  for (const [name, problem] of Object.entries(required) as [keyof LabelFields, string][]) {
    if (!fields[name]) problems[name] = problem;
  }
  if (!/^[A-Z]{2}$/.test(fields.country)) {
    problems.country = 'Enter the country in two letters, such as US';
  } else if (!countryName(fields.country)) {
    problems.country = `No country has the code ${fields.country}. Enter one such as US`;
  }
  if (!/^\d+(\.\d+)?$/.test(fields.bookingWeight) || Number(fields.bookingWeight) <= 0) {
    problems.bookingWeight = 'Enter the weight, such as 0.5';
  }
  if (!/^[1-9]\d*$/.test(fields.items)) problems.items = 'Enter the number of pieces';
  return problems;
}

/** The parcel as it will be sent. */
export type LabelParcel = Omit<LabelFields, 'bookingWeight' | 'items'> & {
  bookingWeight: number;
  items: number;
};

export function readLabelFields(
  typed: LabelFields,
  prepared: LabelFields,
): { parcel: LabelParcel } | { problems: LabelProblems } {
  const trimmed = Object.entries(typed).map(([name, value]) => [name, value.trim()]);
  const fields = Object.fromEntries(trimmed) as LabelFields;
  fields.country = fields.country.toUpperCase();
  const problems = problemsOf(fields, prepared);
  if (Object.keys(problems).length) return { problems };
  const { bookingWeight, items } = fields;
  return { parcel: { ...fields, bookingWeight: Number(bookingWeight), items: Number(items) } };
}
