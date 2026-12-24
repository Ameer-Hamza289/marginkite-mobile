import type { Facts } from '../actions/whatChanged';
import { sellsLabels } from '../booking/couriers';
import { isBeforeTheDoor } from '../figures';
import type { OrderDetail } from '../schemas';

export type Parcel = {
  tracking: string;
  courier: string;
  /** A label that was bought. Cancelling it asks for the money back. */
  isBoughtLabel?: boolean;
};

const ended = new Set(['delivered', 'returned', 'cancelled']);

const courierOf = ({ courierName }: OrderDetail) => courierName || 'the courier';

export function courierNamed(detail: OrderDetail, id: string | null | undefined): string {
  if (!id || !detail.couriers) return courierOf(detail);
  // One that is not connected any more has no name here.
  return detail.couriers.find((courier) => courier.id === id)?.name ?? 'the courier';
}

/** The parcels the server cancels before the order. An older server does not name them itself. */
export function parcelsToCancel(detail: OrderDetail): Parcel[] {
  const { toCancel, pxAll } = detail;
  const parcels = toCancel ?? (pxAll ?? []).filter(({ group }) => !ended.has(group ?? ''));
  return parcels.flatMap(({ tracking, courier }) =>
    tracking
      ? [
          {
            tracking,
            courier: courierNamed(detail, courier),
            isBoughtLabel: sellsLabels(courier ?? ''),
          },
        ]
      : [],
  );
}

/** The parcels the order has or had, without the cancelled ones. */
export function parcelsThatCount({ pxAll, toCancel }: OrderDetail) {
  const listed = pxAll ?? [];
  const unlisted = (toCancel ?? [])
    .filter((parcel) => !listed.some(({ tracking }) => tracking === parcel.tracking))
    .map(({ tracking, courier }) => ({ tracking, courier, status: null }));
  return [...listed.filter(({ group }) => group !== 'cancelled'), ...unlisted];
}

export const countParcels = (detail: OrderDetail) => parcelsThatCount(detail).length;

/**
 * The parcels that should not all be on their way: every one of an order that has several, as only the
 * person knows which to keep, and any that an order still has after it was cancelled or delivered.
 */
export function extraParcels(detail: OrderDetail) {
  const parcels = parcelsToCancel(detail);
  const delivered = detail.pxAll?.some(({ group }) => group === 'delivered');
  if (parcels.length < 2 && !detail.order.cancelled && !delivered) return [];
  return parcels.map((parcel) => {
    const listed = detail.pxAll?.find(({ tracking }) => tracking === parcel.tracking);
    return { ...parcel, status: listed?.status };
  });
}

/** A booked parcel that may still be on its way, but that the server cannot cancel. */
export function parcelLeftBehind(detail: OrderDetail): Parcel | null {
  const { booked, tracking, px } = detail;
  if (!booked || ended.has(px?.group ?? '')) return null;
  if (parcelsToCancel(detail).some((parcel) => parcel.tracking === tracking)) return null;
  return { tracking: tracking ?? '', courier: courierOf(detail) };
}

/** Until the customer has the parcel. After that it is a refund, which is done in Shopify. */
export const canCancel = ({ stage, px }: OrderDetail) =>
  isBeforeTheDoor(stage) && px?.group !== 'delivered';

export const parcelFacts: Facts = {
  'the parcels': (detail) =>
    parcelsToCancel(detail)
      .map(({ tracking }) => tracking)
      .sort()
      .join(' '),
  'the parcel status': ({ px }) => ended.has(px?.group ?? '') && px?.group,
};
