import { percent, signedMoney } from '@/shared/format';

import type { Result } from './api';

export const parcelsText = (count: number) => `${count} ${count === 1 ? 'parcel' : 'parcels'}`;

export const daysText = (days: number) => {
  const rounded = days < 10 ? Math.round(days * 10) / 10 : Math.round(days);
  return `${rounded} ${rounded === 1 ? 'day' : 'days'}`;
};

const groupNames: Record<string, string> = {
  delivered: 'Delivered',
  returned: 'Returned',
  cancelled: 'Cancelled',
  unbooked: 'Waiting for pickup',
  transit: 'On the way',
};

/** The courier's own words, unless it has only a code such as "RO", or nothing at all. */
export function statusText({ status, group }: { status: string; group?: string | null }) {
  if (!/^[A-Z]{0,3}$/.test(status)) return status;
  return groupNames[group ?? ''] ?? (status || 'Status unknown');
}

/** A city or province in one line. Few parcels are counted, but nothing is concluded from them. */
export function resultLine(result: Result, currency: string, courierName?: string) {
  const { parcels, onTheWay, finished, enough, returnRate, profitPerOrder } = result;
  const details = [
    courierName,
    parcelsText(parcels),
    onTheWay ? `${onTheWay} still open` : null,
    finished && !enough ? 'too few to judge' : null,
  ];
  const earned = profitPerOrder === null ? null : `${signedMoney(profitPerOrder, currency)} each`;
  return {
    details: details.filter(Boolean).join(' · '),
    value: returnRate === null ? undefined : `${percent(returnRate)} returned`,
    note: earned ?? undefined,
    tone: enough && (profitPerOrder ?? 0) < 0 ? ('danger' as const) : undefined,
  };
}
