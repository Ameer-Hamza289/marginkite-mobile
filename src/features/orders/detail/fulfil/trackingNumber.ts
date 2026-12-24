import { countParcels, extraParcels, parcelsThatCount } from '../cancel/parcels';
import type { OrderDetail } from '../schemas';

const LONGEST = 40;

/** The tracking number as typed, or what is wrong with it. Couriers all write theirs differently. */
export function readTrackingNumber(typed: string): { tracking: string } | { problem: string } {
  const tracking = typed.trim();
  const looksRight = /^[a-z\d][a-z\d -]*$/i.test(tracking) && /(\d.*){3}/.test(tracking);
  if (looksRight && tracking.length <= LONGEST) return { tracking };
  return { problem: 'Enter the tracking number on the label' };
}

/** Nothing is booked, so the person may have sent it with a courier of their own. */
export const isNotShipped = ({ stage, fulfilled }: OrderDetail) =>
  (stage === 'to_confirm' || stage === 'to_book') && !fulfilled;

/** There are several parcels and none left to cancel: only the person knows which the customer gets. */
export const hasToChoose = (detail: OrderDetail) =>
  countParcels(detail) > 1 && !extraParcels(detail).length;

/** Whether Shopify can be told a tracking number that MarginKite cannot fill in by itself. */
export function takesTrackingNumber(detail: OrderDetail): boolean {
  if (isNotShipped(detail)) return true;
  if (detail.stage !== 'to_fulfill') return false;
  return hasToChoose(detail) || (!detail.tracking && countParcels(detail) < 2);
}

/** The parcels to choose from, by number and how they are doing. */
export function parcelChoices(detail: OrderDetail) {
  if (!hasToChoose(detail)) return [];
  return parcelsThatCount(detail).flatMap(({ tracking, status }) =>
    tracking ? [{ id: tracking, name: status ? `${tracking} · ${status}` : tracking }] : [],
  );
}
