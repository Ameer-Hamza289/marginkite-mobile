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
  const note = size > 999 ? `Over ${signOf(share)}999%` : `${signOf(share)}${size}%`;
  return toned(note, share > 0, wish);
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

/** How much of an hour such as "14:00" had passed by then. The server may leave out an hour without orders. */
function shareOfHour(label: string, hours: number) {
  if (!/^\d{2}:/.test(label)) return 0;
  return Math.min(1, Math.max(0, hours - Number(label.slice(0, 2))));
}

/** Yesterday up to the time it is now, taking its orders in this hour as spread evenly. */
function untilSameTime({ series }: PeriodStats, timezone: string, moment: Date) {
  const hours = minutesIntoDay(timezone, moment) / 60;
  const until = (pick: (hour: PeriodStats['series'][number]) => number) =>
    series.reduce((total, hour) => total + pick(hour) * shareOfHour(hour.label, hours), 0);
  return {
    revenue: until(({ revenue }) => revenue),
    orders: Math.round(until(({ orders }) => orders)),
  };
}

type Source = 'ads' | 'couriers';
type Measure = {
  label: string;
  read: (stats: Figures) => number | null;
  write: (value: number, currency: string) => string;
  wish: Wish;
  isShare?: boolean;
  /** Where it comes from, besides the orders. */
  needs?: Source[];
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

const adMeasures: Measure[] = [
  { label: 'Ad spend', read: ({ spend }) => spend, write: money, wish: 'neither', needs: ['ads'] },
  {
    label: 'Earned per 1 spent on ads',
    read: ({ poas }) => poas,
    write: times,
    wish: 'more',
    needs: ['ads', 'couriers'],
  },
];

function measuresFor(now: Figures): Measure[] {
  const needs: Source[] = ['ads', 'couriers'];
  const notKnown = knowsReturns(now) ? 'No finished parcels' : 'Not known';
  return [
    { label: 'Average order', read: ({ aov }) => aov, write: money, wish: 'more' },
    { label: profitName(now), read: profitOf, write: signedMoney, wish: 'more', needs },
    { label: 'Margin', read: marginOf, write: percent, wish: 'more', isShare: true, needs },
    ...(now.adsLive ? adMeasures : []),
    {
      label: 'Delivered',
      read: returnsOf(({ delivered }) => delivered),
      write: count,
      wish: 'more',
      needs: ['couriers'],
      none: notKnown,
    },
    {
      label: 'Return rate',
      read: returnsOf(({ returnRate }) => returnRate),
      write: percent,
      wish: 'less',
      isShare: true,
      needs: ['couriers'],
      none: notKnown,
    },
    { label: 'Cancelled', read: ({ cancelled }) => cancelled, write: count, wish: 'less' },
  ];
}

export type Row = { label: string; value: string; before?: string; change?: Change };

/** Whether the same ones answered for both periods. Otherwise the two figures are not of the same thing. */
const hasSame: Record<Source, (now: Figures, before: Figures) => boolean> = {
  ads: (now, before) => now.adsLive === before.adsLive,
  couriers: (now, before) =>
    knowsReturns(now) === knowsReturns(before) &&
    String(now.couriersSilent ?? []) === String(before.couriersSilent ?? []),
};

/** Of a period that is only counted in part, less was sold than there was to sell. */
export const areWhole = (now: Figures, before: Figures) => !now.countedFrom && !before.countedFrom;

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
    change: before && other && areWhole(now, before) ? changeOf(now[key], other[key]) : undefined,
  });
  return [row('Sales', 'revenue', money), row('Orders', 'orders', count)];
}

/** The earlier value, unless it was measured from other sources than the new one. */
function earlierValue({ read, needs = [] }: Measure, now: Figures, before?: Figures) {
  const isSame = before && needs.every((source) => hasSame[source](now, before));
  return isSame ? read(before) : null;
}

export function otherRows({ now, before, currency }: Input, comparison: Comparison): Row[] {
  const { isToday } = comparison;
  const otherName = isToday ? 'All of yesterday' : comparison.before.name;
  // A day that is not over cannot be held against a whole one.
  const isComparable = !isToday && before && areWhole(now, before);

  return measuresFor(now).map((measure) => {
    const { label, read, write, wish, isShare, none = 'No orders' } = measure;
    const value = read(now);
    const other = earlierValue(measure, now, before);
    const row: Row = { label, value: value === null ? none : write(value, currency) };
    if (other === null) return row;
    const change = isShare ? changeOfShare : changeOf;
    return {
      ...row,
      before: `${otherName}: ${write(other, currency)}`,
      change: isComparable && value !== null ? change(value, other, wish) : undefined,
    };
  });
}

/** The two periods, without what cannot be shown. */
export function shownOf({ now, before }: Compared) {
  if (isHiddenPeriod(now)) return undefined;
  return { now, before: !isHiddenPeriod(before) && hasOrders(before) ? before : undefined };
}
