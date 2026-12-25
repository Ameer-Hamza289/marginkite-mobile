import { billingFailure } from '@/features/marketing';

import type { Strategy } from './api';

type Problem = { title: string; message: string };

/**
 * Advice rests on orders, on ads and on parcels together. Where one of them failed or is invented, so is the
 * advice, and money would be spent on it.
 */
export function problemOf(strategy: Strategy, currency: string): Problem | undefined {
  const { connections, headline, metaAccount } = strategy;
  const { orders, adSpend, postex } = connections;
  if (orders === 'error') {
    return { title: 'Your orders could not be read', message: 'Shopify did not answer.' };
  }
  if (postex === 'demo') {
    return {
      title: 'No courier is connected',
      message:
        'Connect your courier on the web dashboard: advice needs to know what was delivered.',
    };
  }
  if (postex === 'error') {
    return { title: 'Your parcels could not be read', message: 'The courier did not answer.' };
  }
  // A store without Meta Ads is given invented spend by servers that do not know better yet.
  if (adSpend === 'demo' && headline.spend > 0) {
    return {
      title: 'Meta Ads is not connected',
      message: 'Connect it on the web dashboard: advice needs to know what your ads cost.',
    };
  }
  // Ad amounts in another currency would be counted as the store's own.
  if (adSpend === 'live') return billingFailure(metaAccount, currency);
  return undefined;
}

export const knowsAds = ({ connections }: Strategy) => connections.adSpend === 'live';

/** What the figures leave out, where they can still be shown. */
export function gapsOf({ connections, couriersSilent = [] }: Strategy): string[] {
  const { adSpend, meta } = connections;
  const areCampaignsMissing = adSpend === 'live' && meta === 'error';
  return [
    ...(adSpend === 'live' ? [] : ['Ad spend is not known, so ads are left out of the figures.']),
    ...(areCampaignsMissing
      ? ['Your campaigns could not be read, so there is no advice about them now.']
      : []),
    ...(couriersSilent.length
      ? [`${couriersSilent.join(' and ')} did not answer, so some parcels are missing.`]
      : []),
  ];
}
