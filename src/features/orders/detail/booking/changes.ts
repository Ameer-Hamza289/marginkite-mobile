import { money } from '@/shared/format';

import type { Change } from '../actions/changes';
import { check, done } from '../actions/outcome';
import { fulfilmentWarning } from '../actions/warnings';
import type { OrderDetail } from '../schemas';
import type { Parcel } from './fields';
import type { BookingDraft, Courier } from './schemas';

type Booking = {
  courier: Courier;
  parcel: Parcel;
  /** What the server made of the city the customer wrote, and what the courier takes. */
  draft: Pick<BookingDraft, 'city' | 'limits'>;
};

/**
 * Says so when the parcel does not simply go to the city the customer wrote. The server remembers such
 * a choice for later orders, unless what they wrote is a city of the courier.
 */
function aboutTheCity({ order }: OrderDetail, { courier, parcel, draft: { city } }: Booking) {
  const wrote = order.address.city ?? '';
  const { cityName } = parcel;
  const match = city?.confidence ?? 'none';
  if (['exact', 'learned'].includes(match) && cityName === city?.city) return null;
  const differs = `The customer wrote "${wrote}". This parcel goes to ${cityName}.`;
  if (match === 'exact' || !/[a-z]/i.test(wrote)) return differs;
  return `${differs} Later ${courier.name} orders for "${wrote}" will go to ${cityName} too.`;
}

/** What the courier will get, where that is not what the form says. */
function whatIsAltered({ courier, parcel, draft: { limits } }: Booking): string[] {
  if (!limits) return [];
  // The city goes to the courier on its own, so it is not part of what is cut.
  const address = parcel.deliveryAddress.slice(0, limits.address);
  return [
    ...(address === parcel.deliveryAddress
      ? []
      : [
          `${courier.name} takes only ${limits.address} characters of the address. The rider will see: ${address}`,
        ]),
    ...(parcel.bookingWeight < limits.minWeight
      ? [`${courier.name} books this as ${limits.minWeight} kg, its least weight.`]
      : []),
  ];
}

function describe(detail: OrderDetail, booking: Booking, due: string) {
  const { courier, parcel } = booking;
  const { customerName, customerPhone, deliveryAddress, cityName, bookingWeight, items } = parcel;
  const note = parcel.transactionNotes;
  return [
    detail.confirmed ? null : 'The customer has not confirmed this order yet.',
    `${customerName}, ${customerPhone}\n${deliveryAddress}, ${cityName}`,
    aboutTheCity(detail, booking),
    `The rider will collect ${due}. ${bookingWeight} kg, ${items} ${items === 1 ? 'piece' : 'pieces'}.`,
    ...whatIsAltered(booking),
    note ? `Note for the rider: ${note}` : null,
    `This books a real ${courier.name} parcel.`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

export function bookParcel(detail: OrderDetail, booking: Booking, currency: string): Change {
  const { courier, parcel } = booking;
  const { name, outstanding } = detail.order;
  const invoicePayment = Math.round(Math.max(0, outstanding) * 100) / 100;
  const due = money(invoicePayment, currency);

  return {
    question: {
      title: `Book ${name} with ${courier.name}?`,
      text: describe(detail, booking, due),
      yes: 'Book now',
    },
    alwaysAsk: true,
    // An order whose parcel was cancelled is already fulfilled: only its tracking number changes.
    warning: detail.fulfilled
      ? async () => 'Shopify gets the new tracking number.'
      : fulfilmentWarning,
    ifUnclear: `A parcel may still have been booked. Look in your ${courier.name} account before you book again, as a new parcel can take a while to show here.`,
    send: async (api) => {
      const reply = await api.book({
        ...parcel,
        courier: courier.id,
        // The person has seen and agreed to this city, whether or not it was a guess.
        cityConfirmed: true,
        invoicePayment,
      });
      const text = `Booked with ${reply.courierName}: ${reply.tracking}, collecting ${due}.`;
      if (reply.fulfilled) return done(text);
      const why = reply.fulfillError ? `: ${reply.fulfillError}` : '';
      const unfinished = detail.fulfilled
        ? `Shopify still has the old tracking number${why}. Change it in Shopify.`
        : `Shopify did not mark the order fulfilled${why}. Use "Mark fulfilled" to finish.`;
      return check(`${text} Do not book it again. ${unfinished}`);
    },
  };
}

export const markFulfilled = ({ order, tracking }: OrderDetail): Change => ({
  question: {
    title: `Mark ${order.name} fulfilled?`,
    text: `Shopify gets the tracking number ${tracking ?? ''}.`,
    yes: 'Mark fulfilled',
  },
  alwaysAsk: true,
  warning: fulfilmentWarning,
  send: async (api) => {
    const reply = await api.fulfill();
    return done(`${order.name} is marked fulfilled in Shopify with ${reply.tracking}.`);
  },
});
