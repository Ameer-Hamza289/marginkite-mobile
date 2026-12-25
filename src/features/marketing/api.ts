import { z } from 'zod';

import { costFigures, courierState, readRecent, sourceState } from '@/features/business';

/** A campaign: what Meta counted, and what became of its orders in the store. */
const campaign = z.object({
  id: z.string(),
  name: z.string(),
  /** Null for orders whose campaign Meta does not name. */
  status: z.string().nullable(),
  spend: z.number(),
  /** Of everyone who saw it, how many opened its link. */
  ctr: z.number().nullable(),
  shopOrders: z.number(),
  shopRevenue: z.number(),
  delivered: z.number(),
  returned: z.number(),
  pending: z.number(),
  cpa: z.number().nullable(),
  returnRate: z.number().nullable(),
  /** Sales for each 1 spent: in the store, delivered, and as Meta claims. */
  roas: z.number().nullable(),
  deliveredRoas: z.number().nullable(),
  metaRoas: z.number().nullable(),
  /** After product, courier, returns and ads, with orders on the way at the usual delivery rate. */
  expectedProfit: z.number(),
  /** What was left after those costs for each 1 spent. Below 1 the ads lose money. */
  profitRoas: z.number().nullable(),
});

export const marketingReport = z.object({
  storeId: z.string().optional(),
  connections: z.object({
    orders: sourceState,
    /** The campaigns, and the spend unless `adSpend` says otherwise. */
    meta: sourceState,
    /** Where the spend itself comes from. Missing on a server that does not say yet. */
    adSpend: sourceState.optional(),
    postex: courierState,
  }),
  /** The account's currency is null when Meta did not say it. */
  metaAccount: z.object({ currency: z.string().nullable(), fx: z.number() }).nullish(),
  kpis: z.object({
    ...costFigures,
    spend: z.number(),
    metaOrders: z.number(),
    metaRevenue: z.number(),
    metaCpa: z.number().nullable(),
    metaRoas: z.number().nullable(),
    deliveredRoas: z.number().nullable(),
  }),
  campaigns: z.array(campaign),
  /** From seeing an ad to getting the parcel. */
  funnel: z.array(z.object({ label: z.string(), value: z.number() })),
  sources: z.array(
    z.object({ key: z.string(), label: z.string(), orders: z.number(), revenue: z.number() }),
  ),
  links: z.object({ adsManager: z.string().nullish() }).nullish(),
});

export type MarketingReport = z.infer<typeof marketingReport>;
export type Campaign = z.infer<typeof campaign>;

/** The same read for the list and for one of its campaigns, so that opening one is instant. */
export const readMarketing = (days: number, timezone: string) =>
  readRecent({ name: 'marketing', schema: marketingReport }, days, timezone);
