import { z } from 'zod';

const source = z.object({ status: z.enum(['live', 'demo', 'error']) });
const count = z.number().int().nonnegative();

export const dashboardReply = z.object({
  connections: z.object({ shopify: source, meta: source, postex: source }),
  kpis: z.object({
    orders: count,
    revenue: z.number(),
    spend: z.number(),
    returnRate: z.number().nullable(),
  }),
});

export const taskCountsReply = z.object({
  counts: z.object({ to_confirm: count, to_book: count, flagged: count }),
});

export type Dashboard = z.infer<typeof dashboardReply>;
export type TaskCounts = z.infer<typeof taskCountsReply>['counts'];
