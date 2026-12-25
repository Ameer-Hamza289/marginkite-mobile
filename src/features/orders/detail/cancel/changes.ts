import { money } from '@/shared/format';

import type { Change } from '../actions/changes';
import { check, done, type Outcome } from '../actions/outcome';
import type { OrderDetail } from '../schemas';
import { parcelFacts, parcelLeftBehind, parcelsToCancel } from './parcels';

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

const inWords = ({ tracking, courier }: { tracking: string; courier: string }) =>
  `Parcel ${tracking} is cancelled with ${courier} first.`;

/** What happens to the parcels, if there are any. */
function aboutParcels(detail: OrderDetail): string[] {
  const parcels = parcelsToCancel(detail);
  const left = parcelLeftBehind(detail);
  return [
    ...parcels.map(inWords),
    ...(parcels.length
      ? ['If the courier refuses, for example because it was picked up, the order stays open.']
      : []),
    ...(left
      ? [
          `${nameOf(left)} is not cancelled with the order. Cancel it with ${left.courier} yourself.`,
        ]
      : []),
  ];
}

/** Orders booked before MarginKite, or elsewhere, can lack a number. */
const nameOf = ({ tracking }: { tracking: string }) =>
  tracking ? `Parcel ${tracking}` : 'The booked parcel';

/** Shopify decides what it can still put back once an order is fulfilled. */
function aboutStock({ fulfilled }: OrderDetail, restock: boolean): string {
  if (!restock) return 'Items do not go back into stock.';
  if (!fulfilled) return 'Items go back into stock.';
  return 'Shopify is asked to put the items back in stock. Check that it did, as the order was already marked as sent.';
}

/** What to report, and whether the person still has something to do. */
function outcomeOf(detail: OrderDetail, results: string[], pending: boolean): Outcome {
  const { name } = detail.order;
  const report = results.length ? `${results.join('. ')}.` : `${name} was already cancelled.`;
  const left = [parcelLeftBehind(detail), ...parcelsToCancel(detail)].filter(
    (parcel) =>
      parcel && !(parcel.tracking && results.some((line) => line.includes(parcel.tracking))),
  );
  const toDo = left.map(
    (parcel) => parcel && `${nameOf(parcel)} was not cancelled. Ask ${parcel.courier} to stop it.`,
  );
  if (pending) toDo.push('Look again in a minute, and do not book it meanwhile.');
  return toDo.length ? check([report, ...toDo].join(' ')) : done(report);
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
    aboutParcels(detail).join(' '),
    `${aboutStock(detail, restock)} The customer is ${notify ? '' : 'not '}emailed.`,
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
    restsOn: parcelFacts,
    send: async (api) => {
      const parcels = parcelsToCancel(detail).map(({ tracking }) => tracking);
      const { results, pending } = await api.cancel(cancellation, parcels);
      return outcomeOf(detail, results, Boolean(pending));
    },
  };
}
