import { money } from '@/shared/format';

import type { Change } from '../actions/changes';
import { check, done } from '../actions/outcome';
import type { OrderDetail } from '../schemas';

/** Shopify's reasons, in the words of the web dashboard. */
export const reasons = [
  { id: 'CUSTOMER', name: 'Customer changed mind' },
  { id: 'FRAUD', name: 'Fake or fraud order' },
  { id: 'INVENTORY', name: 'Out of stock' },
  { id: 'DECLINED', name: 'Payment declined' },
  { id: 'STAFF', name: 'Staff error' },
  { id: 'OTHER', name: 'Other' },
] as const;

export type Cancellation = {
  reason: (typeof reasons)[number]['id'];
  note: string;
  restock: boolean;
  notify: boolean;
};

const courierOf = ({ courierName }: OrderDetail) => courierName || 'the courier';

const isWithCourier = ({ group }: { group?: string | null }) =>
  group === 'transit' || group === 'unbooked';

/** The parcels the server cancels before the order. An older server does not name them itself. */
const parcelsToCancel = ({ toCancel, pxAll }: OrderDetail): string[] =>
  (toCancel ?? (pxAll ?? []).filter(isWithCourier)).flatMap(({ tracking }) => tracking ?? []);

/** What happens to the parcels, if there are any. */
function aboutParcels(detail: OrderDetail): string | null {
  const parcels = parcelsToCancel(detail);
  const courier = courierOf(detail);
  if (parcels.length) {
    const which =
      parcels.length === 1 ? `Parcel ${parcels[0]} is` : `Parcels ${parcels.join(', ')} are`;
    return `${which} cancelled with ${courier} first. If ${courier} refuses, for example because it was picked up, the order stays open.`;
  }
  if (!detail.booked) return null;
  return `Parcel ${detail.tracking ?? ''} may not be cancelled with the order, as ${courier} does not list it. You may have to cancel it with ${courier} yourself.`;
}

function aboutMoney({ order }: OrderDetail, currency: string): string | null {
  if (!order.advance) return null;
  return `The customer paid ${money(order.advance, currency)} in advance. It is not refunded, so send it back yourself.`;
}

export function cancelOrder(
  detail: OrderDetail,
  cancellation: Cancellation,
  currency: string,
): Change {
  const { name } = detail.order;
  const { restock, notify } = cancellation;
  const text = [
    'This cannot be undone.',
    aboutParcels(detail),
    `${restock ? 'Items go back into stock.' : 'Items do not go back into stock.'} The customer is ${notify ? '' : 'not '}emailed.`,
    aboutMoney(detail, currency),
  ];

  return {
    question: {
      title: `Cancel ${name}?`,
      text: text.filter(Boolean).join('\n\n'),
      yes: 'Cancel order',
      no: 'Keep order',
      destructive: true,
    },
    alwaysAsk: true,
    ifUnclear: 'Check the parcel and the order before you try again: one may be cancelled already.',
    send: async (api) => {
      const { results } = await api.cancel(cancellation);
      const report = results.length ? `${results.join('. ')}.` : `${name} was already cancelled.`;
      const { tracking } = detail;
      if (!tracking || results.some((line) => line.includes(tracking))) return done(report);
      const courier = courierOf(detail);
      return check(`${report} Parcel ${tracking} was not cancelled. Ask ${courier} to stop it.`);
    },
  };
}
