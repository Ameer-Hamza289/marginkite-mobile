import type { Change } from '../actions/changes';
import { check, done } from '../actions/outcome';
import type { OrderDetail } from '../schemas';
import { type Parcel, parcelFacts, parcelsToCancel } from './parcels';

/** Cancels one parcel with its courier. The order itself stays as it is. */
export function cancelParcel(detail: OrderDetail, { tracking, courier }: Parcel): Change {
  const { order, fulfilled } = detail;
  const aboutOrder = order.cancelled
    ? null
    : `${order.name} stays open. Make sure this is not the parcel you send.`;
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
    ifUnclear: `Parcel ${tracking} may be cancelled already, or picked up. Ask ${courier} before you try again.`,
    send: async (api) => {
      await api.cancelParcel(tracking);
      return done(`Parcel ${tracking} is cancelled with ${courier}.`);
    },
    // The courier's list can lag. Still seeing two, someone may cancel the one that is left.
    lookAgain: (now) =>
      parcelsToCancel(now).some((parcel) => parcel.tracking === tracking)
        ? check(
            `Parcel ${tracking} is cancelled with ${courier}, but is still listed below. Do not cancel another one because of that.`,
          )
        : null,
  };
}
