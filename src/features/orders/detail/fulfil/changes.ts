import type { Change } from '../actions/changes';
import { done } from '../actions/outcome';
import { fulfilmentWarning } from '../actions/warnings';
import type { Facts } from '../actions/whatChanged';
import { aboutTheLastTry, bookingFacts } from '../booking/changes';
import { parcelFacts, parcelsToCancel } from '../cancel/parcels';
import type { OrderDetail } from '../schemas';
import { isNotShipped } from './trackingNumber';

/** Marks the order fulfilled with the number of the parcel MarginKite knows. */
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

/** What a tracking number given by the person rests on, besides the facts every change does. */
export const trackingNumberFacts: Facts = {
  ...bookingFacts,
  ...parcelFacts,
  'the cancelled parcel': ({ cancelledParcel }) => cancelledParcel?.tracking,
};

function aboutNotShipped(detail: OrderDetail) {
  if (!isNotShipped(detail)) return [];
  return [
    aboutTheLastTry(detail),
    detail.confirmed ? null : 'The customer has not confirmed this order yet.',
    'No courier is booked by this.',
  ];
}

/** Choosing one parcel leaves the others with their couriers. */
function aboutOtherParcels(detail: OrderDetail, chosen: string) {
  const others = parcelsToCancel(detail)
    .map(({ tracking }) => tracking)
    .filter((tracking) => tracking !== chosen);
  if (!others.length) return null;
  return `Not cancelled by this: ${others.join(', ')}. You may be charged for it, and the customer may get both.`;
}

/** Marks the order fulfilled with a number the person typed or chose. */
export const fulfilWith = (detail: OrderDetail, tracking: string): Change => ({
  ...markFulfilled({ ...detail, tracking }),
  question: {
    title: `Mark ${detail.order.name} fulfilled?`,
    text: [
      `Shopify gets the tracking number ${tracking}. Check it, as the customer will follow it.`,
      aboutOtherParcels(detail, tracking),
      ...aboutNotShipped(detail),
    ]
      .filter(Boolean)
      .join('\n\n'),
    yes: 'Mark fulfilled',
  },
  tellsLastBooking: Boolean(detail.unclearBooking),
  restsOn: trackingNumberFacts,
  send: async (api) => {
    const reply = await api.fulfill(tracking);
    return done(`${detail.order.name} is marked fulfilled in Shopify with ${reply.tracking}.`);
  },
});
