import type { BookingDraft } from './schemas';

/** What a person can change before booking, as typed. */
export type Fields = {
  cityName: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  bookingWeight: string;
  items: string;
  transactionNotes: string;
};

export type Problems = Partial<Record<keyof Fields, string>>;

export function fieldsOf(payload: NonNullable<BookingDraft['payload']>): Fields {
  return {
    cityName: payload.cityName ?? '',
    customerName: payload.customerName ?? '',
    customerPhone: payload.customerPhone ?? '',
    deliveryAddress: payload.deliveryAddress ?? '',
    bookingWeight: String(payload.bookingWeight),
    items: String(payload.items),
    transactionNotes: payload.transactionNotes ?? '',
  };
}

const trimmed = (fields: Fields) =>
  Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, value.trim()])) as Fields;

const isAmount = (text: string) => /^\d+(\.\d+)?$/.test(text) && Number(text) > 0;
const isCount = (text: string) => /^[1-9]\d*$/.test(text);

/** Catches slips before anything is asked. The server and the courier check the rest. */
function problemsOf(fields: Fields, courierName: string): Problems {
  const problems: Problems = {};
  if (!fields.cityName) problems.cityName = `Pick the ${courierName} city`;
  if (!fields.customerName) problems.customerName = "Enter the customer's name";
  if (!fields.customerPhone) problems.customerPhone = 'Enter a phone number';
  if (fields.deliveryAddress.length < 8) problems.deliveryAddress = 'Enter the full address';
  if (!isAmount(fields.bookingWeight)) problems.bookingWeight = 'Enter the weight, such as 0.5';
  if (!isCount(fields.items)) problems.items = 'Enter the number of pieces';
  return problems;
}

/** One line for beside the button, as the fields with problems may be out of sight. */
export function summaryOf(problems: Record<string, string>, state: string): string | undefined {
  const all = Object.values(problems);
  return all.length ? `${state}. To fix: ${all.join('. ')}.` : undefined;
}

/** The details as they will be sent. */
export type Parcel = Omit<Fields, 'bookingWeight' | 'items'> & {
  bookingWeight: number;
  items: number;
};

export function readFields(
  typed: Fields,
  courierName: string,
): { parcel: Parcel } | { problems: Problems } {
  const fields = trimmed(typed);
  const problems = problemsOf(fields, courierName);
  if (Object.keys(problems).length) return { problems };
  const { bookingWeight, items } = fields;
  return { parcel: { ...fields, bookingWeight: Number(bookingWeight), items: Number(items) } };
}
