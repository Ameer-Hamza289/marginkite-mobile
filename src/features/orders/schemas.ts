import { z } from 'zod';

/** Why a parcel needs the courier to be asked about it. */
export const followup = z.object({
  /** What it is stuck on, such as `hub` or `pickup`; `title` says it in words. */
  kind: z.string(),
  title: z.string(),
  since: z.string(),
  idleHours: z.number(),
  latest: z.string(),
  /** When the courier was asked about it before. */
  sent: z.array(z.object({ at: z.string() })),
  /** Nobody asked in the last 24 hours. */
  due: z.boolean(),
});

const row = z.object({
  gid: z.string(),
  name: z.string(),
  createdAt: z.string(),
  customer: z.string().nullish(),
  city: z.string().nullish(),
  phone: z.string().nullish(),
  total: z.number(),
  outstanding: z.number(),
  payment: z.string(),
  items: z.string(),
  image: z.string().nullish(),
  // Left open: a stage added on the server must not break the whole list.
  stage: z.string(),
  flags: z.array(z.object({ tone: z.string(), text: z.string() })),
  tracking: z.string().nullish(),
  courier: z.string().nullish(),
  courierName: z.string().nullish(),
  followup: followup.nullish(),
  px: z
    .object({
      status: z.string().nullish(),
      city: z.string().nullish(),
      amount: z.number().nullish(),
    })
    .nullish(),
  risk: z.object({ level: z.string() }).nullish(),
});

export const ordersReply = z.object({
  storeId: z.string().optional(),
  sample: z.boolean().optional(),
  generatedAt: z.string().optional(),
  rows: z.array(row),
});

const source = z.object({ status: z.enum(['live', 'demo', 'error']) });

/** The part of the dashboard that says whether the orders are the store's own. */
export const shopifyReply = z.object({
  storeId: z.string().optional(),
  connections: z.object({ shopify: source, orders: source.optional() }),
});

export type OrderRow = z.infer<typeof row>;
export type FollowUp = z.infer<typeof followup>;
