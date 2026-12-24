import { fullDay } from '@/shared/format';

import { type Compared, isHiddenPeriod, type PeriodStats } from './api';
import { hasOrders, knowsReturns } from './compare';
import type { Comparison } from './periods';

export const onlyLast60Days = (since: string) =>
  `Shopify shares only the last 60 days of orders, from ${fullDay(since)} on. The web dashboard says how to change that.`;

function aboutSources(stats: PeriodStats): string[] {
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

function aboutBefore({ before }: Compared, { name }: Comparison['before']): string[] {
  if (isHiddenPeriod(before)) {
    return [`${name} cannot be counted. ${onlyLast60Days(before.orderHistoryFrom)}`];
  }
  if (!hasOrders(before)) return [`There are no orders to compare with: ${name}.`];
  if (!before.countedFrom) return [];
  return [`${name} is not counted in full. ${onlyLast60Days(before.countedFrom)}`];
}

/** What a person must know to read the figures right. */
export function notesOn(data: Compared, now: PeriodStats, comparison: Comparison): string[] {
  return [
    ...(now.countedFrom ? [onlyLast60Days(now.countedFrom)] : []),
    ...aboutSources(now),
    ...aboutBefore(data, comparison.before),
    'Profit is after product cost, couriers, returns and ads. Orders on the way are counted at your usual delivery rate. Your other expenses are not taken off.',
  ];
}
