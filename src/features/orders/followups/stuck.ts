import type { StuckParcel } from '../detail/followup/message';
import type { FollowUp, OrderRow } from '../schemas';

/** The stuck parcels of one courier, as a message goes to one courier only. */
export type CourierParcels = { id: string; name: string; parcels: StuckParcel[] };

function parcelOf({ tracking, name, city, px, followup }: OrderRow): StuckParcel | null {
  if (!tracking || !followup?.due) return null;
  return { tracking, order: name, city: px?.city || city, cod: px?.amount, followUp: followup };
}

/**
 * The parcels that are due, by courier. Those asked about in the last 24 hours are left out, and with
 * `only` all but these tracking numbers.
 */
export function stuckByCourier(rows: OrderRow[], only?: string[]): CourierParcels[] {
  const couriers = new Map<string, CourierParcels>();
  for (const row of rows) {
    const parcel = parcelOf(row);
    if (!parcel || (only && !only.includes(parcel.tracking))) continue;
    const id = row.courier ?? '';
    const known = couriers.get(id) ?? { id, name: row.courierName || 'the courier', parcels: [] };
    known.parcels.push(parcel);
    couriers.set(id, known);
  }
  return [...couriers.values()];
}

const newsOf = ({ kind, latest, sent, due }: FollowUp) =>
  [kind, latest, sent.length, due].join('|');

const byTracking = (rows: OrderRow[]) => new Map(rows.map((row) => [row.tracking, row]));

/** The server says nothing at all, not even `null`, when the courier did not answer it. */
const isUnknown = ({ followup, stage }: OrderRow) =>
  followup === undefined && ['to_fulfill', 'in_transit'].includes(stage);

/** The orders whose parcel moved, or was asked about, after the message was written. */
export function changedSince(written: StuckParcel[], rows: OrderRow[]): string[] {
  const latest = byTracking(rows);
  const isChanged = ({ tracking, followUp }: StuckParcel) => {
    const row = latest.get(tracking);
    if (row && isUnknown(row)) return false;
    return !row?.followup || newsOf(row.followup) !== newsOf(followUp);
  };
  return written.filter(isChanged).map(({ order }) => order);
}

/** Every one was asked about after the message was written. */
export function areAllAsked(written: StuckParcel[], rows: OrderRow[]): boolean {
  const latest = byTracking(rows);
  return written.every(({ tracking, followUp }) => {
    const now = latest.get(tracking)?.followup;
    return now && !now.due && now.sent.length > followUp.sent.length;
  });
}

export const parcelsInWords = (count: number) => `${count} ${count === 1 ? 'parcel' : 'parcels'}`;
