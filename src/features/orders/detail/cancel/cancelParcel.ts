import type { Change } from '../actions/changes';
import { check, done } from '../actions/outcome';
import type { OrderDetail } from '../schemas';
import { countParcels, type Parcel, parcelFacts, parcelsToCancel } from './parcels';

function aboutTheOrder(detail: OrderDetail) {
  const { name, cancelled } = detail.order;
  if (cancelled) return null;
  return countParcels(detail) === 1
    ? `${name} stays open, and you can book it again.`
    : `${name} stays open. Make sure this is not the parcel you send.`;
}

/** What the courier does about it. The carrier of a bought label decides later on the money. */
const inWords = ({ tracking, courier, isBoughtLabel }: Parcel) =>
  isBoughtLabel
    ? {
        ask: `${courier} is asked to refund the label. The courier on the label can still refuse that. This cannot be undone.`,
        done: `Parcel ${tracking} is cancelled. ${courier} was asked to refund the label.`,
      }
    : {
        ask: `It is cancelled with ${courier}. This cannot be undone.`,
        done: `Parcel ${tracking} is cancelled with ${courier}.`,
      };

/**
 * Cancels one parcel with its courier. The order itself stays as it is. `first` is something to be sure of
 * before saying yes.
 */
export function cancelParcel(detail: OrderDetail, parcel: Parcel, first?: string): Change {
  const { tracking, courier } = parcel;
  const words = inWords(parcel);
  const { order, fulfilled } = detail;
  const aboutShopify =
    fulfilled && !order.cancelled
      ? `If ${tracking} is the tracking number in Shopify, change it there.`
      : null;

  return {
    question: {
      title: `Cancel parcel ${tracking}?`,
      text: [first, words.ask, aboutTheOrder(detail), aboutShopify].filter(Boolean).join('\n\n'),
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
      return done(words.done);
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
