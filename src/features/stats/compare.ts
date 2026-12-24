import { minutesIntoDay, money, percent, signedMoney, timeIn } from '@/shared/format';

import { type Compared, type Figures, isHiddenPeriod, type PeriodStats } from './api';
import type { Comparison } from './periods';

export type Change = { note: string; tone?: 'good' | 'danger' };
/** Whether more of it is good news. Ad spend is neither. */
type Wish = 'more' | 'less' | 'neither';

function toned(note: string, isMore: boolean, wish: Wish): Change {
  if (wish === 'neither') return { note };
  return { note, tone: isMore === (wish === 'more') ? 'good' : 'danger' };
}
const signOf = (difference: number) => (difference > 0 ? '+' : '−');

/** How much more or less it is, in percents of what it was. Nothing can be said of what was zero. */
export function changeOf(now: number, before: number, wish: Wish = 'more'): Change | undefined {
  if (before === 0) return undefined;
  const share = (now - before) / Math.abs(before);
  const size = Math.round(Math.abs(share) * 100);
  if (!size) return { note: 'Same' };
  return toned(`${signOf(share)}${size > 999 ? '999' : size}%`, share > 0, wish);
}

/** For what is a percentage itself: "5% more" of 20% could mean 21% or 25%. */
function changeOfShare(now: number, before: number, wish: Wish): Change {
  const points = Math.round((now - before) * 100);
  if (!points) return { note: 'Same' };
  const size = Math.abs(points);
  return toned(`${signOf(points)}${size} ${size === 1 ? 'point' : 'points'}`, points > 0, wish);
}

/** Without Meta Ads the spend is unknown, so it is not taken off what the orders earned either. */
export function profitOf({ profit, spend, adsLive }: Figures): number | null {
  if (profit === null) return null;
  return adsLive ? profit : profit + spend;
}
export const profitName = ({ adsLive }: Figures) => (adsLive ? 'Profit' : 'Profit before ads');

/** What was delivered and returned is only known from the couriers. */
export const knowsReturns = ({ couriersLive }: Figures) => couriersLive !== false;

/** Yesterday up to the time it is now, taking its orders in this hour as spread evenly. */
function untilSameTime({ series }: PeriodStats, timezone: string, moment: Date) {
  const hours = minutesIntoDay(timezone, moment) / 60;
  const until = (pick: (hour: PeriodStats['series'][number]) => number) =>
    series.reduce(
      (total, hour, index) => total + pick(hour) * Math.min(1, Math.max(0, hours - index)),
      0,
    );
  return {
    revenue: until(({ revenue }) => revenue),
    orders: Math.round(until(({ orders }) => orders)),
  };
}

type Measure = {
  label: string;
  read: (stats: Figures) => number | null;
  write: (value: number, currency: string) => string;
  wish: Wish;
  isShare?: boolean;
  /** Said when there is no value. */
  none?: string;
};
const count = (value: number) => String(value);
const times = (value: number) => `${value.toFixed(1)}×`;

const marginOf = (stats: Figures) => {
  const profit = profitOf(stats);
  return profit === null || !stats.revenue ? null : profit / stats.revenue;
};
const returnsOf = (pick: (stats: Figures) => number | null) => (stats: Figures) =>
  knowsReturns(stats) ? pick(stats) : null;

function measuresFor(now: Figures): Measure[] {
  const ads: Measure[] = [
    { label: 'Ad spend', read: ({ spend }) => spend, write: money, wish: 'neither' },
    { label: 'Earned per 1 spent on ads', read: ({ poas }) => poas, write: times, wish: 'more' },
  ];
  const notKnown = knowsReturns(now) ? 'No finished parcels' : 'Not known';
  return [
    { label: 'Average order', read: ({ aov }) => aov, write: money, wish: 'more' },
    { label: profitName(now), read: profitOf, write: signedMoney, wish: 'more' },
    { label: 'Margin', read: marginOf, write: percent, wish: 'more', isShare: true },
    ...(now.adsLive ? ads : []),
    {
      label: 'Delivered',
      read: returnsOf(({ delivered }) => delivered),
      write: count,
      wish: 'more',
      none: notKnown,
    },
    {
      label: 'Return rate',
      read: returnsOf(({ returnRate }) => returnRate),
      write: percent,
      wish: 'less',
      isShare: true,
      none: notKnown,
    },
    { label: 'Cancelled', read: ({ cancelled }) => cancelled, write: count, wish: 'less' },
  ];
}

export type Row = { label: string; value: string; before?: string; change?: Change };

/** Both periods count from their first day, with the same sources: otherwise a change says nothing. */
const isFair = (now: Figures, before: Figures) =>
  !now.countedFrom && !before.countedFrom && now.adsLive === before.adsLive;

export const hasOrders = ({ orders, cancelled, spend, adsLive }: Figures) =>
  orders > 0 || cancelled > 0 || (adsLive && spend > 0);

type Input = { now: PeriodStats; before?: PeriodStats; currency: string; timezone: string };

/** Sales and orders, which for today are compared with yesterday up to the same time. */
export function mainRows(input: Input, comparison: Comparison): Row[] {
  const { now, before, currency, timezone } = input;
  const moment = new Date(now.generatedAt);
  const { isToday } = comparison;
  const other = before && isToday ? untilSameTime(before, timezone, moment) : before;
  const { name } = comparison.before;
  const otherName = isToday ? `${name} by ${timeIn(timezone, moment)}` : name;

  const row = (label: string, key: 'revenue' | 'orders', write: Measure['write']): Row => ({
    label,
    value: write(now[key], currency),
    before: other && `${otherName}: ${write(other[key], currency)}`,
    change: before && other && isFair(now, before) ? changeOf(now[key], other[key]) : undefined,
  });
  return [row('Sales', 'revenue', money), row('Orders', 'orders', count)];
}

export function otherRows({ now, before, currency }: Input, comparison: Comparison): Row[] {
  const { isToday } = comparison;
  const otherName = isToday ? 'All of yesterday' : comparison.before.name;

  return measuresFor(now).map(({ label, read, write, wish, isShare, none = 'No orders' }) => {
    const value = read(now);
    const other = before ? read(before) : null;
    const row: Row = { label, value: value === null ? none : write(value, currency) };
    if (!before || other === null) return row;
    // A day that is not over cannot be held against a whole one.
    const isComparable = value !== null && !isToday && isFair(now, before);
    const change = isShare ? changeOfShare : changeOf;
    return {
      ...row,
      before: `${otherName}: ${write(other, currency)}`,
      change: isComparable ? change(value, other, wish) : undefined,
    };
  });
}

/** The two periods, without what cannot be shown. */
export function shownOf({ now, before }: Compared) {
  if (isHiddenPeriod(now)) return undefined;
  return { now, before: !isHiddenPeriod(before) && hasOrders(before) ? before : undefined };
}
