import { money } from '@/shared/format';
import type { Question } from '@/shared/ui';

import type { OrderDetail } from '../schemas';
import type { Advance, NewAddress, OrderActionsApi } from './api';
import { check, done, type Outcome } from './outcome';
import { autoBookingWarning, type Warning } from './warnings';
import type { Facts } from './whatChanged';

/** One thing that can be done to an order: what to ask, what to send and how to report it. */
export type Change = {
  question: Question;
  /** Always ask. Otherwise the question is only asked when the warning has something to say. */
  alwaysAsk?: boolean;
  /** What else the change can set off. */
  warning?: Warning;
  /** What it rests on besides the facts every change does. */
  restsOn?: Facts;
  /** It books a parcel, so its outcome is about a booking. */
  isBooking?: boolean;
  /** Its question already says how the last booking ended, from what the server remembers. */
  tellsLastBooking?: boolean;
  /** What to do when it failed but may have gone through; by default, to check the order. */
  ifUnclear?: string;
  send: (api: OrderActionsApi) => Promise<Outcome>;
  /** A better outcome than `send` gave, now that the order was read again. */
  lookAgain?: (now: OrderDetail) => Outcome | null;
};

// Money and address changes also lift the hold that kept a confirmed order from being booked.
export const warningOnceFree = ({ confirmed, booked }: OrderDetail) =>
  confirmed && !booked ? autoBookingWarning : undefined;

export const confirmOrder = ({ order }: OrderDetail): Change => ({
  question: { title: `Confirm ${order.name}?`, text: '', yes: 'Confirm' },
  warning: autoBookingWarning,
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
  question: { title: `Is the address of ${detail.order.name} fine?`, text: '', yes: 'It is fine' },
  warning: warningOnceFree(detail),
  send: async (api) => {
    await api.addressOk();
    return done('The address is marked as fine.');
  },
});

export const saveAddress = (detail: OrderDetail, address: NewAddress): Change => ({
  question: { title: `Save this address for ${detail.order.name}?`, text: '', yes: 'Save' },
  warning: warningOnceFree(detail),
  send: async (api) => {
    const { check: looks } = await api.address(address);
    if (!looks || looks.ok) return done('Address saved in Shopify.');
    return check(
      `Address saved in Shopify. It still looks incomplete: ${looks.reasons.join(', ')}. It no longer holds the order back from booking.`,
    );
  },
});

/** What the rider will ask for: a booked parcel keeps the amount it was booked with. */
export function collectedText(detail: OrderDetail, left: number, currency: string): string {
  const unpaid = `${money(left, currency)} will be left`;
  if (!detail.booked) return `${unpaid} to collect on delivery.`;
  const courier = detail.courierName || 'courier';
  const collects = detail.px?.amount;
  if (collects === null || collects === undefined) {
    return `${unpaid} unpaid. The ${courier} parcel keeps the amount it was booked with.`;
  }
  if (Math.abs(collects - left) <= 1) {
    return `${unpaid}, and the ${courier} parcel already collects that.`;
  }
  const keeps = `${unpaid} unpaid, but the ${courier} parcel keeps collecting ${money(collects, currency)}`;
  // Once it is picked up it cannot be booked again.
  if (detail.px?.group === 'unbooked') return `${keeps} until you rebook it.`;
  return `${keeps}. If it is picked up, only ${courier} can change that.`;
}

type WrongCod = { courierName: string; parcel: number } | null | undefined;

/** The change is made, but a parcel booked before it may now collect the wrong amount. */
export function doneUnlessWrongCod(text: string, wrong: WrongCod, currency: string): Outcome {
  if (!wrong) return done(text);
  return check(
    `${text} The ${wrong.courierName} parcel still collects ${money(wrong.parcel, currency)}, which has to be put right.`,
  );
}

export function recordAdvance(detail: OrderDetail, advance: Advance, currency: string): Change {
  const { name, outstanding } = detail.order;
  const inWords = (amount: number) => money(amount, currency);
  const left = Math.max(0, outstanding - advance.amount);

  return {
    question: {
      title: `Record ${inWords(advance.amount)} on ${name}?`,
      text: `Paid by ${advance.method}. It is saved as a payment. ${collectedText(detail, left, currency)}`,
      yes: 'Record payment',
    },
    alwaysAsk: true,
    warning: warningOnceFree(detail),
    send: async (api) => {
      const { outstanding: unpaid, codFix } = await api.advance(advance);
      const text = `${inWords(advance.amount)} recorded. ${inWords(unpaid)} left to collect.`;
      return doneUnlessWrongCod(text, codFix, currency);
    },
  };
}

export type CodFix = NonNullable<OrderDetail['codFix']>;

/** Where a new parcel goes. Rebooking starts from Shopify, not from what was typed for the last one. */
function goesTo({ address }: OrderDetail['order']): string {
  const { name, phone, address1, address2 } = address;
  const where = [name, phone, address1, address2].filter(Boolean).join(', ');
  return `It goes to ${where}, as saved in Shopify. Corrections typed when booking are not kept.`;
}

export function rebook({ order, fulfilled }: OrderDetail, fix: CodFix, currency: string): Change {
  const due = money(fix.due, currency);
  const ifUnpaid = fix.paidAhead
    ? `Do this only if the customer did not pay ${money(fix.paidAhead, currency)} in advance, or they will pay it twice. `
    : '';
  const fulfils = fulfilled
    ? 'Shopify gets the new tracking number.'
    : 'The order is also marked fulfilled in Shopify, which may message the customer.';

  return {
    question: {
      title: `Rebook ${order.name}?`,
      text: `${ifUnpaid}${fix.courierName} parcel ${fix.tracking} is cancelled, and a new one is booked to collect ${due}. ${goesTo(order)} ${fulfils} You will need to print a new label.`,
      yes: 'Cancel and rebook',
    },
    alwaysAsk: true,
    isBooking: true,
    ifUnclear: `Check the order and your ${fix.courierName} account before you book again.`,
    send: async (api) => {
      const { tracking, cod, fulfillError } = await api.rebook();
      const text = `Booked again as ${tracking}, collecting ${money(cod, currency)}. Print the new label.`;
      return fulfillError ? check(`${text} Shopify was not updated: ${fulfillError}`) : done(text);
    },
  };
}
