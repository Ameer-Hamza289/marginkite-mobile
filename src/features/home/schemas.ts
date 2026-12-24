import { z } from 'zod';

const source = z.object({ status: z.enum(['live', 'demo', 'error']) });
/** One day of the last 30, with the day as its label. */
const salesDay = z.object({ label: z.string(), revenue: z.number() });
const count = z.number().int().nonnegative();

export const dashboardReply = z.object({
  /** The store these figures belong to. Older servers do not say. */
  storeId: z.string().optional(),
  generatedAt: z.string(),
  connections: z.object({
    shopify: source,
    meta: source,
    /** `partial` names couriers that did not answer. */
    postex: source.extend({ partial: z.array(z.string()).optional() }),
    /** Orders and ad spend on their own, apart from the other things Shopify and Meta are asked. */
    orders: source.optional(),
    adSpend: source.optional(),
  }),
  series: z.array(salesDay).nullish(),
  metaAccount: z.object({ currency: z.string().nullable(), fx: z.number() }).nullish(),
  kpis: z.object({
    orders: count,
    revenue: z.number(),
    spend: z.number(),
    returnRate: z.number().nullable(),
  }),
});

export const taskCountsReply = z.object({
  storeId: z.string().optional(),
  sample: z.boolean().optional(),
  generatedAt: z.string().optional(),
  counts: z.object({ to_confirm: count, to_book: count, flagged: count }),
});

export type SalesDay = z.infer<typeof salesDay>;
export type Dashboard = z.infer<typeof dashboardReply>;
export type TaskCounts = z.infer<typeof taskCountsReply>['counts'];
