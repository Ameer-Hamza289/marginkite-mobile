import type { Line } from './products';
import type { Discount, KnownDiscount } from './schemas';

export type PaymentType = 'cod' | 'full' | 'part';

/** The form as it is filled in. */
export type Fields = {
  name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  lines: Line[];
  code: string;
  /** For a code that is not among the store's own. */
  discountKind: Discount['kind'];
  discountValue: string;
  shipping: string;
  payment: PaymentType;
  method: string;
  paid: string;
  note: string;
  /** Whether to book it right away. */
  book: boolean;
  courier?: string;
  emailCustomer: boolean;
};

export const emptyFields: Fields = {
  name: '',
  phone: '',
  email: '',
  address: '',
  city: '',
  lines: [],
  code: '',
  discountKind: 'percent',
  discountValue: '',
  shipping: '',
  payment: 'cod',
  method: 'Bank transfer',
  paid: '',
  note: '',
  book: true,
  emailCustomer: false,
};

/** Whether leaving would lose something. */
export const isFilledIn = ({ name, phone, address, lines, note }: Fields) =>
  lines.length > 0 || [name, phone, address, note].some((text) => text.trim() !== '');

/** The store's own code that was typed, however it was capitalised. */
export const knownCode = (codes: KnownDiscount[], typed: string) =>
  codes.find(({ code }) => code.toLowerCase() === typed.trim().toLowerCase());
