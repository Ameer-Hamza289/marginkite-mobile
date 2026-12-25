import type { Glance } from '@/features/business';
import { exactMoney, quantity } from '@/shared/format';

import { type Move, readSupplies, type Supply } from './api';

/** Few enough days that new stock may not arrive in time, as on the web. */
const SOON_DAYS = 5;

export const isRunningOut = ({ low, daysLeft }: Supply) =>
  low || (daysLeft !== null && daysLeft <= SOON_DAYS);

/** On the way to the page: how many supplies are running out. */
export const suppliesGlance: Glance<{ supplies: Supply[] }> = {
  read: readSupplies,
  status: ({ supplies }) => {
    const runningLow = supplies.filter(isRunningOut).length;
    return runningLow ? `${runningLow} running low` : undefined;
  },
};

export function lastsFor({ onHand, daysLeft }: Supply): string {
  if (onHand <= 0) return 'Out of stock';
  if (daysLeft === null) return 'Not used in the last 30 days';
  if (daysLeft < 1) return 'Lasts less than a day';
  // The server's pace can give part of a day, and a day not yet reached is no day of stock.
  const days = Math.floor(daysLeft);
  return `Lasts about ${days} ${days === 1 ? 'day' : 'days'}`;
}

/** How a count that is being typed differs from what MarginKite has, so that a slip shows before it is saved. */
export function differenceOf(counted: number | undefined, onHand: number): string | undefined {
  if (counted === undefined) return undefined;
  const difference = counted - onHand;
  if (!difference) return 'That is what MarginKite thinks too.';
  const how = difference < 0 ? 'fewer' : 'more';
  return `That is ${quantity(Math.abs(difference))} ${how} than MarginKite thinks.`;
}

export function useOf({ qtyPer, usePer, matchSkus }: Supply): string {
  const only = matchSkus ? `, for SKUs starting with ${matchSkus}` : '';
  return `${quantity(qtyPer)} per ${usePer}${only}`;
}

const kinds: Record<string, string> = {
  start: 'Starting count',
  restock: 'Added stock',
  count: 'Counted',
  use: 'Parcel booked',
  unuse: 'Booking cancelled',
  return: 'Parcel returned',
};

/** One change to the count: what it was, by how much, and what is left. */
export function aboutMove(move: Move, currency: string) {
  const kind = kinds[move.kind] ?? move.kind;
  const about = move.order ?? move.tracking;
  const price = move.unitCost ? `${exactMoney(move.unitCost, currency)} each` : '';
  // The server notes the same words when nothing was typed.
  const note = move.note === kind ? '' : move.note;
  return {
    title: [kind, about].filter(Boolean).join(' '),
    details: [note, price].filter(Boolean).join(' · '),
    change: `${move.qty > 0 ? '+' : ''}${quantity(move.qty)}`,
    left: typeof move.balance === 'number' ? `${quantity(move.balance)} left` : undefined,
  };
}
