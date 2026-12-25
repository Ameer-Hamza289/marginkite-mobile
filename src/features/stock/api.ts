import { z } from 'zod';

import type { StoreRead } from '@/features/business';
import { request } from '@/shared/api';

// The server goes through every product and a month of orders, and starts over for each request.
const TIMEOUT_MS = 90_000;

const daysLeft = z.number().nullable();

const variant = z.object({
  /** Empty for a product without variants. */
  title: z.string(),
  sku: z.string(),
  qty: z.number().nullable(),
  tracked: z.boolean(),
  sold30: z.number(),
  daysLeft,
});

const product = z.object({
  id: z.string(),
  title: z.string(),
  image: z.string().nullable(),
  tracked: z.boolean(),
  /** Null when Shopify does not count it. */
  inStock: z.number().nullable(),
  sold30: z.number(),
  daysLeft,
  variants: z.array(variant),
});

const supply = z.object({
  id: z.string(),
  name: z.string(),
  onHand: z.number(),
  used30: z.number().nullable(),
  daysLeft,
  low: z.boolean(),
});

/** Counts only: the server leaves out every cost and price. */
export const stockReply = z.object({
  /** The number of days that what sold is counted over. */
  days: z.number(),
  summary: z.object({
    products: z.number(),
    out: z.number(),
    low: z.number(),
    units: z.number(),
    sold30: z.number(),
    suppliesLow: z.number(),
  }),
  products: z.array(product),
  supplies: z.array(supply),
  sample: z.boolean(),
});

export type Stock = z.infer<typeof stockReply>;
export type StockedProduct = z.infer<typeof product>;

export const readStock: StoreRead<Stock> = {
  name: 'stock',
  load: (token) => request('/api/desk/stock', { schema: stockReply, token, timeoutMs: TIMEOUT_MS }),
  isSample: ({ sample }) => sample,
};
