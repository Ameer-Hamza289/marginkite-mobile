import type { StuckParcel } from '../detail/followup/message';
import type { OrderRow } from '../schemas';

/** The stuck parcels of one courier, as a message goes to one courier only. */
export type CourierParcels = { id: string; name: string; parcels: StuckParcel[] };

function parcelOf({ tracking, name, city, px, followup }: OrderRow): StuckParcel | null {
  if (!tracking || !followup?.due) return null;
  return { tracking, order: name, city: px?.city || city, cod: px?.amount, followUp: followup };
}

/**
 * Who has to be asked about what now; not what somebody asked about in the last 24 hours. `only` keeps it
 * to these tracking numbers.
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

const newsOf = ({ followUp: { kind, latest, sent } }: StuckParcel) =>
  [kind, latest, sent.at(-1)?.at].join('|');

/** The orders whose parcel has other news than when the message was written, or is not stuck any more. */
export function changedSince(written: StuckParcel[], now: StuckParcel[]): string[] {
  const news = new Map(now.map((parcel) => [parcel.tracking, newsOf(parcel)]));
  return written
    .filter((parcel) => news.get(parcel.tracking) !== newsOf(parcel))
    .map(({ order }) => order);
}

export const parcelsInWords = (count: number) => `${count} ${count === 1 ? 'parcel' : 'parcels'}`;
