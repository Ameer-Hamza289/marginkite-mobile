import { fullDay } from '@/shared/format';

import { type Compared, type Figures, isHiddenPeriod, type PeriodStats } from './api';
import { hasOrders, knowsReturns } from './compare';
import type { Comparison } from './periods';

export const onlyLast60Days = (since: string) =>
  `Shopify shares only the last 60 days of orders, from ${fullDay(since)} on. The web dashboard says how to change that.`;

export function aboutSources(stats: Figures): string[] {
  const { adsLive, couriersSilent = [] } = stats;
  const notes: string[] = [];
  if (!adsLive) notes.push('Meta Ads is not connected or did not answer, so ad spend is missing.');
  if (!knowsReturns(stats)) {
    notes.push('No courier answered, so deliveries and returns are missing and profit is a guess.');
  } else if (couriersSilent.length) {
    notes.push(`${couriersSilent.join(' and ')} did not answer, so their parcels are missing.`);
  }
  return notes;
}

function aboutBefore({ now, before }: Compared, { name }: Comparison['before']): string[] {
  if (isHiddenPeriod(before)) {
    return [`${name} cannot be counted. ${onlyLast60Days(before.orderHistoryFrom)}`];
  }
  if (!hasOrders(before)) return [`There are no orders to compare with: ${name}.`];
  const known = isHiddenPeriod(now) ? [] : aboutSources(now);
  const sources = aboutSources(before)
    .filter((note) => !known.includes(note))
    .map((note) => `${name}: ${note}`);
  if (!before.countedFrom) return sources;
  return [...sources, `${name} is not counted in full. ${onlyLast60Days(before.countedFrom)}`];
}

/** What a person must know to read the figures right. */
export function notesOn(data: Compared, now: PeriodStats, comparison: Comparison): string[] {
  return [
    ...(now.countedFrom ? [onlyLast60Days(now.countedFrom)] : []),
    ...aboutSources(now),
    ...aboutBefore(data, comparison.before),
    `Profit is after product cost, couriers${now.adsLive ? ', returns and ads' : ' and returns'}. Orders on the way are counted at your usual delivery rate. Your other expenses are not taken off.`,
  ];
}
