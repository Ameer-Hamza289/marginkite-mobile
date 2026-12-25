import { money, percent, signedMoney } from '@/shared/format';

import type { Campaign, MarketingReport } from './api';

export const times = (value: number | null) =>
  value === null ? 'Not known' : `${value.toFixed(1)}×`;

export const ordersText = (count: number) => `${count} ${count === 1 ? 'order' : 'orders'}`;

/** Small shares keep a decimal: of an ad's viewers, 0.8% and 1.4% are far apart. */
export const fineShare = (share: number) =>
  share < 0.1 ? `${Math.round(share * 1000) / 10}%` : percent(share);

/** What became of the orders is only known when every courier answered. */
export const knowsOutcomes = ({ connections: { postex } }: MarketingReport) =>
  postex.status === 'live' && !postex.partial?.length;

/** Without the store's orders, every campaign would seem to have sold nothing. */
export function ordersProblem({ connections: { orders } }: MarketingReport): string | undefined {
  return orders.status === 'error' ? `Your orders could not be read: ${orders.error}` : undefined;
}

/** Why the ad figures cannot be shown, if so. */
export function adsProblem(report: MarketingReport, currency: string): string | undefined {
  const { connections, metaAccount } = report;
  const { status, error } = connections.meta;
  if (status === 'demo')
    return 'Connect Meta Ads on the web dashboard to see what your ads bring in.';
  if (status === 'error') return `Meta did not answer: ${error}`;
  // Without a rate the server passes the amounts on as they are.
  if (!metaAccount || metaAccount.fx !== 1 || metaAccount.currency === currency) return undefined;
  const billedIn = metaAccount.currency;
  if (billedIn) {
    return `Your ads are billed in ${billedIn}. Set its exchange rate on the web dashboard to see them in ${currency}.`;
  }
  return 'Meta did not say which currency your ads are billed in. Try again in a few minutes.';
}

/** Orders came from it, but Meta does not know it, so what it cost is within the other campaigns. */
export const isUnnamed = ({ status, spend }: Campaign) => status === null && spend === 0;

/** Meta has more words for one that still runs, such as WITH_ISSUES. */
export const isStopped = (status: string) => /PAUSED|ARCHIVED|DELETED/.test(status);

const statusText = (status: string | null) => {
  if (!status) return null;
  return isStopped(status) ? 'Paused' : 'Running';
};

/** A campaign in one line: what it cost, and what it left. */
export function campaignLine(campaign: Campaign, currency: string, hasOutcomes: boolean) {
  const { status, spend, shopOrders, shopRevenue, expectedProfit, roas } = campaign;
  const cost = isUnnamed(campaign) ? 'Ad cost not known' : `${money(spend, currency)} spent`;
  const details = [statusText(status), cost, ordersText(shopOrders)];
  const shared = { details: details.filter(Boolean).join(' · ') };
  if (isUnnamed(campaign)) return { ...shared, value: money(shopRevenue, currency), note: 'Sales' };
  if (!hasOutcomes) {
    return { ...shared, value: money(shopRevenue, currency), note: `Sales, ${times(roas)}` };
  }
  return {
    ...shared,
    value: signedMoney(expectedProfit, currency),
    note: expectedProfit < 0 ? 'Loss' : 'Profit',
    tone: expectedProfit < 0 ? ('danger' as const) : ('good' as const),
  };
}
