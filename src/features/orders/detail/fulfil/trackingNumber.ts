import { countParcels, courierNamed, parcelsThatCount } from '../cancel/parcels';
import type { OrderDetail } from '../schemas';

const LONGEST = 40;

/** The tracking number as typed, or what is wrong with it. Couriers all write theirs differently. */
export function readTrackingNumber(typed: string): { tracking: string } | { problem: string } {
  const tracking = typed.trim();
  const looksRight = /^[a-z\d][a-z\d ./_-]*$/i.test(tracking) && /(\d.*){3}/.test(tracking);
  if (looksRight && tracking.length <= LONGEST) return { tracking };
  return { problem: 'Enter the tracking number on the label' };
}

/**
 * Nothing was ever booked, so the person may have sent it with a courier of their own. After a cancelled
 * parcel the server keeps asking to book the order, even once it is fulfilled, so that would go wrong.
 */
export const isNotShipped = ({ stage, fulfilled, pxAll, cancelledParcel }: OrderDetail) =>
  (stage === 'to_confirm' || stage === 'to_book') &&
  !fulfilled &&
  !pxAll?.length &&
  !cancelledParcel;

/** Only the person knows which of several parcels the customer gets. */
export const hasToChoose = (detail: OrderDetail) => countParcels(detail) > 1;

/** Whether Shopify can be told a tracking number that MarginKite cannot fill in by itself. */
export const takesTrackingNumber = (detail: OrderDetail) =>
  isNotShipped(detail) ||
  (detail.stage === 'to_fulfill' && (hasToChoose(detail) || !detail.tracking));

/** The parcels to choose from, by number and how they are doing. */
export function parcelChoices(detail: OrderDetail) {
  if (!hasToChoose(detail)) return [];
  return parcelsThatCount(detail).flatMap(({ tracking, courier, status }) =>
    tracking
      ? [
          {
            id: tracking,
            name: [courierNamed(detail, courier), tracking, status].filter(Boolean).join(' · '),
          },
        ]
      : [],
  );
}
