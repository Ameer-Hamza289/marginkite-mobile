import { money, percent, signedMoney } from '@/shared/format';

import type { Campaign, MarketingReport } from './api';

export const times = (value: number | null) =>
  value === null ? 'Not known' : `${value.toFixed(1)}×`;
/** A screen reader reads the sign oddly. */
export const timesSpoken = (value: number | null) =>
  value === null ? 'Not known' : `${value.toFixed(1)} times`;

/** Each 1 of the store's money that was spent, written in it: "Sales per Rs 1 spent". */
export const perOneSpent = (currency: string) => `per ${money(1, currency)} spent`;

/** What comes back of each 1 spent, to the same tenth as the "×" figures. */
export function backPerOne(value: number, currency: string) {
  if (currency === 'PKR') return `Rs ${value.toFixed(1)}`;
  const tenths = { minimumFractionDigits: 1, maximumFractionDigits: 1 };
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, ...tenths }).format(value);
}

export const ordersText = (count: number) => `${count} ${count === 1 ? 'order' : 'orders'}`;

/** Small shares keep a decimal: of an ad's viewers, 0.8% and 1.4% are far apart. */
export const fineShare = (share: number) =>
  share < 0.1 ? `${Math.round(share * 1000) / 10}%` : percent(share);

/** What became of the orders is only known when every courier answered. */
export const knowsOutcomes = ({ connections: { postex } }: MarketingReport) =>
  postex.status === 'live' && !postex.partial?.length;

/** What failed, in plain words: the server's own ("Token expired") tell the owner nothing to do. */
export type Failure = { title: string; message: string; canRetry: boolean };

const tryLater = 'Try again in a few minutes.';

/** Without the store's orders, every campaign would seem to have sold nothing. */
export function ordersFailure({ connections: { orders } }: MarketingReport): Failure | undefined {
  if (orders.status !== 'error') return undefined;
  return { title: 'Your orders could not be read', message: tryLater, canRetry: true };
}

/** Asking again cannot help when Meta no longer lets MarginKite in. */
const isLockedOut = (error: string | null | undefined) =>
  /token|expired|revoked|permission|reconnect/i.test(error ?? '');

/** Without the spend, every figure built on it would be invented or zero. */
export function adsFailure({
  connections: { meta, adSpend },
}: MarketingReport): Failure | undefined {
  if (meta.status === 'error' && isLockedOut(meta.error)) {
    const message = 'Reconnect Meta Ads on the web dashboard to see what your ads bring in.';
    return { title: 'Meta Ads needs connecting again', message, canRetry: false };
  }
  if (meta.status === 'error') {
    return { title: 'Meta Ads did not answer', message: tryLater, canRetry: true };
  }
  if (adSpend?.status === 'error') {
    return { title: 'Your ad spend could not be read', message: tryLater, canRetry: true };
  }
  return undefined;
}

type Problem = Pick<Failure, 'title' | 'message'>;

const inWords = (failure: Problem | undefined) => failure && `${failure.title}. ${failure.message}`;

export const ordersProblem = (report: MarketingReport) => inWords(ordersFailure(report));

/**
 * Why ad amounts are not in the store's currency, if so. Without a rate the server passes them on
 * as they are.
 */
export function billingFailure(
  metaAccount: MarketingReport['metaAccount'],
  currency: string,
): Problem | undefined {
  if (!metaAccount || metaAccount.fx !== 1 || metaAccount.currency === currency) return undefined;
  const billedIn = metaAccount.currency;
  if (billedIn) {
    return {
      title: `Your ads are billed in ${billedIn}`,
      message: `Set its exchange rate on the web dashboard to see them in ${currency}.`,
    };
  }
  return { title: 'Meta did not say which currency your ads are billed in', message: tryLater };
}

/** Why the ad figures cannot be shown, if so. */
export function adsProblem(report: MarketingReport, currency: string): string | undefined {
  const { connections, metaAccount } = report;
  if (connections.meta.status === 'demo')
    return 'Connect Meta Ads on the web dashboard to see what your ads bring in.';
  const failure = adsFailure(report);
  if (failure) return inWords(failure);
  if (connections.adSpend?.status === 'demo') {
    return 'MarginKite does not have your ad spend yet. Check Meta Ads on the web dashboard.';
  }
  return inWords(billingFailure(metaAccount, currency));
}

/** Orders came from it, but Meta does not know it, so what it cost is within the other campaigns. */
export const isUnnamed = ({ status, spend }: Campaign) => status === null && spend === 0;

/** The states in which Meta still delivers a campaign. Any other, such as DISAPPROVED, spends nothing. */
const deliveringStates = ['ACTIVE', 'WITH_ISSUES', 'IN_PROCESS'];
export const isStopped = (status: string) => !deliveringStates.includes(status);

/** Meta's own words. A status not known here says nothing, rather than something untrue. */
const statusNames: Record<string, string> = {
  ACTIVE: 'Running',
  PAUSED: 'Paused',
  CAMPAIGN_PAUSED: 'Paused',
  ADSET_PAUSED: 'Paused',
  ARCHIVED: 'Stopped',
  DELETED: 'Deleted',
  WITH_ISSUES: 'Has a problem',
  DISAPPROVED: 'Not approved',
  PENDING_REVIEW: 'In review',
  IN_PROCESS: 'In review',
};
const statusText = (status: string | null) => (status && statusNames[status]) || null;

/** A profit is only good news when the products' costs were taken off it. */
function profitTone(profit: number, isCostKnown: boolean) {
  if (profit < 0) return 'danger' as const;
  return isCostKnown ? ('good' as const) : undefined;
}

type Known = { hasOutcomes: boolean; isCostKnown: boolean };

/** A campaign in one line: what it cost, and what it left. */
export function campaignLine(campaign: Campaign, currency: string, known: Known) {
  const { hasOutcomes, isCostKnown } = known;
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
    tone: profitTone(expectedProfit, isCostKnown),
  };
}

/** What the figures beside the campaigns are. */
export function aboutCampaigns(report: MarketingReport) {
  if (report.connections.postex.status === 'demo') {
    return 'Only sales are known. Connect your courier on the web dashboard to see what is left of them.';
  }
  if (!knowsOutcomes(report)) {
    return 'A courier did not answer, so only sales are known, not what was left of them.';
  }
  const profit =
    'What each one leaves after product cost, couriers, returns and its ads. Orders on the way are counted at your usual delivery rate.';
  // Such orders are missing from the campaign that brought them.
  return report.campaigns.some(isUnnamed)
    ? `${profit} Some orders do not say which campaign brought them, so the others can look worse than they are.`
    : profit;
}
