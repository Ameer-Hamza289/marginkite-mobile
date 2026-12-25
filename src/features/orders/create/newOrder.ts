import { amountIn } from '@/shared/format';

import { readAmount } from '../detail/actions/amount';
import { type Fields, knownCode, type PaymentType } from './fields';
import type { Discount, KnownDiscount } from './schemas';
import { type Totals, totalsOf } from './totals';

/** An order as the server takes it. */
export type NewOrder = {
  customer: { name: string; phone: string; email: string };
  address: { address1: string; city: string };
  lines: { variantId: string; quantity: number }[];
  shipping: number;
  discount: Discount | null;
  payment: { type: PaymentType; method: string; amount?: number };
  note: string;
  notify: boolean;
  book: boolean;
  courier?: string;
  /** The city as the courier spells it. */
  cityName?: string;
};

export type Problems = Partial<Record<keyof Fields, string>>;
/** What each part of the form gets. */
export type CardProps = {
  fields: Fields;
  problems: Problems;
  onChange: (part: Partial<Fields>) => void;
};

type Read = { order: NewOrder; totals: Totals; collects: number };

/** What the form is read against. */
export type Known = {
  codes: KnownDiscount[];
  /** The courier that takes the parcel, unless it is booked later. */
  courier?: { id: string; name: string };
  /** The typed city as that courier spells it. */
  courierCity?: string;
  inWords: (amount: number) => string;
};

/** The discount, `null` for none, or undefined while its amount makes no sense. */
export function discountOf(fields: Fields, codes: KnownDiscount[]): Discount | null | undefined {
  const code = fields.code.trim();
  if (!code) return null;
  const known = knownCode(codes, code);
  if (known) return { code: known.code, kind: known.kind, value: known.value };
  if (fields.discountKind === 'shipping') return { code, kind: 'shipping', value: 0 };
  const value = amountIn(fields.discountValue);
  if (!value || (fields.discountKind === 'percent' && value > 100)) return undefined;
  return { code, kind: fields.discountKind, value };
}

/** The shipping charge, or undefined while it makes no sense. Nothing typed means none. */
export const shippingOf = ({ shipping }: Fields) => (shipping.trim() ? amountIn(shipping) : 0);

const isEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);

function customerProblems(fields: Fields, { courier, courierCity }: Known): Problems {
  const problems: Problems = {};
  const email = fields.email.trim();
  if (!fields.name.trim()) problems.name = "Enter the customer's name";
  if (fields.phone.replace(/\D/g, '').length < 10) problems.phone = 'Enter the full phone number';
  if (email && !isEmail(email)) problems.email = 'Enter a full email address, or none';
  // Couriers refuse an address shorter than this.
  if (fields.address.trim().length < 8) problems.address = 'Enter the full address';
  if (!fields.city.trim()) problems.city = 'Enter the city';
  else if (courier && !courierCity) problems.city = `Pick a city that ${courier.name} delivers to`;
  return problems;
}

/** What the customer paid ahead, or what is wrong with it. */
function readPaid({ payment, paid }: Fields, total: number, inWords: Known['inWords']) {
  if (payment === 'cod') return { amount: 0 };
  if (payment === 'full') return { amount: total };
  const read = readAmount(paid, { max: total, inWords: inWords(total) });
  const coversAll = 'amount' in read && read.amount >= total;
  return coversAll ? { problem: 'That is the whole order. Choose "Paid in full".' } : read;
}

function orderOf(fields: Fields, { courier, courierCity }: Known): Omit<NewOrder, MoneyParts> {
  const email = fields.email.trim();
  return {
    customer: { name: fields.name.trim(), phone: fields.phone.trim(), email },
    address: { address1: fields.address.trim(), city: fields.city.trim() },
    lines: fields.lines.map(({ product, quantity }) => ({
      variantId: product.variantId,
      quantity,
    })),
    note: fields.note.trim(),
    notify: fields.emailCustomer && email !== '',
    book: Boolean(courier),
    ...(courier && { courier: courier.id, cityName: courierCity }),
  };
}
type MoneyParts = 'shipping' | 'discount' | 'payment';

function priceProblems(fields: Fields, codes: KnownDiscount[]): Problems {
  const problems: Problems = {};
  if (!fields.lines.length) problems.lines = 'Add a product';
  if (discountOf(fields, codes) === undefined) {
    problems.discountValue = 'Enter what the code takes off';
  }
  if (shippingOf(fields) === undefined) problems.shipping = 'Enter an amount, or nothing';
  return problems;
}

/** Reads the form, or says what is wrong with it. The server checks the same and more. */
export function readNewOrder(fields: Fields, known: Known): Read | { problems: Problems } {
  const problems = { ...customerProblems(fields, known), ...priceProblems(fields, known.codes) };
  const discount = discountOf(fields, known.codes) ?? null;
  const totals = totalsOf(fields.lines, shippingOf(fields) ?? 0, discount);
  const paid = readPaid(fields, totals.total, known.inWords);
  if ('problem' in paid) problems.paid = paid.problem;
  if (Object.keys(problems).length || !('amount' in paid)) return { problems };

  const { payment, method } = fields;
  const order: NewOrder = {
    ...orderOf(fields, known),
    shipping: totals.shipping,
    discount,
    payment: { type: payment, method, ...(payment === 'part' && { amount: paid.amount }) },
  };
  return { order, totals, collects: Math.max(0, totals.total - paid.amount) };
}

/**
 * One short line for beside the button, as the fields with problems may be out of sight. Each field
 * names its own problem, so with several the line names the first on the page and how many there are:
 * a long list would fill the bar, and with large text the screen.
 */
export function summaryOf(problems: Problems): string | undefined {
  const { lines, ...rest } = problems;
  const all = [lines, ...Object.values(rest)].filter((one): one is string => Boolean(one));
  if (!all.length) return undefined;
  if (all.length === 1) return `Not created yet. To fix: ${all[0]}.`;
  return `Not created yet. ${all.length} things to fix, starting with: ${all[0]}.`;
}
