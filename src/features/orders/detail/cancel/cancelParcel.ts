import type { Change } from '../actions/changes';
import { done } from '../actions/outcome';
import type { OrderDetail } from '../schemas';
import { type Parcel, parcelFacts } from './parcels';

/** Cancels one parcel with its courier. The order itself stays as it is. */
export function cancelParcel(detail: OrderDetail, { tracking, courier }: Parcel): Change {
  const { order, fulfilled } = detail;
  const aboutOrder = order.cancelled
    ? null
    : `${order.name} stays open. Make sure the other parcel is the one you send.`;
  const aboutShopify =
    fulfilled && !order.cancelled
      ? `If ${tracking} is the tracking number in Shopify, change it there.`
      : null;

  return {
    question: {
      title: `Cancel parcel ${tracking}?`,
      text: [`It is cancelled with ${courier}. This cannot be undone.`, aboutOrder, aboutShopify]
        .filter(Boolean)
        .join('\n\n'),
      yes: 'Cancel parcel',
      no: 'Keep parcel',
      destructive: true,
    },
    alwaysAsk: true,
    // Someone else may have cancelled the other one meanwhile, which would leave none.
    restsOn: parcelFacts,
    ifUnclear: `The parcel may be cancelled already. Look in your ${courier} account before you try again.`,
    send: async (api) => {
      await api.cancelParcel(tracking);
      return done(`Parcel ${tracking} is cancelled with ${courier}.`);
    },
  };
}
