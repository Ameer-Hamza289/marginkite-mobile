import { money } from '@/shared/format';

import type { OrderDetail } from '../schemas';
import type { Advance, NewAddress, OrderActionsApi } from './api';
import type { Question } from './approve';
import { check, done, type Outcome } from './outcome';

/** One thing that can be done to an order: what to ask, what to send and how to report it. */
export type Change = {
  question: Question;
  /** Always ask. Otherwise the question is only asked when auto-booking could act on the change. */
  alwaysAsk?: boolean;
  /** The change can leave the order free for auto-booking to pick up. */
  mayAutoBook?: boolean;
  /** Read the order again just before sending, and stop if it is not what the person saw. */
  recheck?: boolean;
  send: (api: OrderActionsApi) => Promise<Outcome>;
};

// Money and address changes also lift the hold that kept a confirmed order from being booked.
const freesForBooking = ({ confirmed, booked }: OrderDetail) => Boolean(confirmed && !booked);

export const confirmOrder = ({ order }: OrderDetail): Change => ({
  question: { title: `Confirm ${order.name}?`, text: '', yes: 'Confirm' },
  mayAutoBook: true,
  send: async (api) => {
    await api.confirm(true);
    return done(`${order.name} is confirmed.`);
  },
});

export const undoConfirmation = ({ order }: OrderDetail): Change => ({
  question: { title: `Undo the confirmation of ${order.name}?`, text: '', yes: 'Undo' },
  send: async (api) => {
    await api.confirm(false);
    return done(`${order.name} is no longer confirmed.`);
  },
});

export const acceptAddress = (detail: OrderDetail): Change => ({
  question: { title: 'Is the address fine?', text: '', yes: 'It is fine' },
  mayAutoBook: freesForBooking(detail),
  recheck: true,
  send: async (api) => {
    await api.addressOk();
    return done('The address is marked as fine.');
  },
});

export const saveAddress = (detail: OrderDetail, address: NewAddress): Change => ({
  question: { title: 'Save this address?', text: '', yes: 'Save' },
  mayAutoBook: freesForBooking(detail),
  recheck: true,
  send: async (api) => {
    const { check: looks } = await api.address(address);
    if (!looks || looks.ok) return done('Address saved in Shopify.');
    return check(
      `Address saved in Shopify. It still looks incomplete: ${looks.reasons.join(', ')}`,
    );
  },
});

export function recordAdvance(detail: OrderDetail, advance: Advance, currency: string): Change {
  const { name, outstanding } = detail.order;
  const inWords = (amount: number) => money(amount, currency);
  const left = Math.max(0, outstanding - advance.amount);

  return {
    question: {
      title: `Record ${inWords(advance.amount)} on ${name}?`,
      text: `Paid by ${advance.method}. It is saved as a payment. ${inWords(left)} will be left to collect on delivery.`,
      yes: 'Record payment',
    },
    alwaysAsk: true,
    mayAutoBook: freesForBooking(detail),
    recheck: true,
    send: async (api) => {
      const { outstanding: unpaid, codFix } = await api.advance(advance);
      const text = `${inWords(advance.amount)} recorded. ${inWords(unpaid)} left to collect.`;
      if (!codFix) return done(text);
      return check(
        `${text} The ${codFix.courierName} parcel still collects ${inWords(codFix.parcel)}, so rebook it.`,
      );
    },
  };
}

type CodFix = NonNullable<OrderDetail['codFix']>;

export function rebook({ order, fulfilled }: OrderDetail, fix: CodFix, currency: string): Change {
  const due = money(fix.due, currency);
  const fulfils = fulfilled
    ? 'Shopify gets the new tracking number.'
    : 'The order is also marked fulfilled in Shopify, which may message the customer.';

  return {
    question: {
      title: `Rebook ${order.name}?`,
      text: `${fix.courierName} parcel ${fix.tracking} is cancelled, and a new one is booked to collect ${due}. ${fulfils} You will need to print a new label.`,
      yes: 'Cancel and rebook',
    },
    alwaysAsk: true,
    recheck: true,
    send: async (api) => {
      const { tracking, cod, fulfillError } = await api.rebook();
      const text = `Booked again as ${tracking}, collecting ${money(cod, currency)}. Print the new label.`;
      return fulfillError ? check(`${text} Shopify was not updated: ${fulfillError}`) : done(text);
    },
  };
}
