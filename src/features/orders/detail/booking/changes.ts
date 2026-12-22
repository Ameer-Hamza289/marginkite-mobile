import { money } from '@/shared/format';

import type { Change } from '../actions/changes';
import { check, done } from '../actions/outcome';
import { fulfilmentWarning } from '../actions/warnings';
import type { OrderDetail } from '../schemas';
import type { Parcel } from './fields';
import type { Courier } from './schemas';

type Booking = {
  courier: Courier;
  parcel: Parcel;
  /** The city was not a sure match for what the customer wrote. */
  cityGuessed: boolean;
};

function describe({ order }: OrderDetail, { courier, parcel, cityGuessed }: Booking, due: string) {
  const { customerName, customerPhone, deliveryAddress, cityName, bookingWeight, items } = parcel;
  return [
    `${customerName}, ${customerPhone}\n${deliveryAddress}, ${cityName}`,
    cityGuessed
      ? `The customer wrote "${order.address.city ?? ''}". Booking confirms the city is ${cityName}.`
      : null,
    `The rider will collect ${due}. ${bookingWeight} kg, ${items} ${items === 1 ? 'piece' : 'pieces'}.`,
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
