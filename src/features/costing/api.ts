import { z } from 'zod';

import type { StoreRead } from '@/features/business';
import { request } from '@/shared/api';

// The server reads Shopify's products in several rounds.
const TIMEOUT_MS = 60_000;

const extras = z.record(z.string(), z.number());

export const rulesReply = z.object({
  /** How many times its cost a product sells for, by how much it costs. The last one has no limit. */
  tiers: z.array(z.object({ upTo: z.number().nullable(), markup: z.number() })),
  /** A price this far above a hundred goes up to its 99, otherwise down to the one below. */
  roundCutoff: z.number(),
  /** The crossed-out price is this many percent above the price. Zero for none. */
  comparePct: z.number(),
  /** What the store counts besides purchase, packaging and shipping. */
  costFields: z.array(z.object({ key: z.string(), label: z.string(), lostOnReturn: z.boolean() })),
  /** The usual costs of a kind of product, known by how its SKU begins. */
  categories: z.array(
    z.object({
      prefix: z.string(),
      label: z.string(),
      type: z.string(),
      packaging: z.number(),
      shipping: z.number(),
      extras: extras.optional(),
      /** Where the cost of the message card was kept before there were `extras`. */
      card: z.number().optional(),
    }),
  ),
});

const item = z.object({
  purchase: z.number(),
  packaging: z.number(),
  shipping: z.number(),
  extras: extras.nullish(),
  card: z.number().nullish(),
  /** Null when it goes by the tiers. */
  markup: z.number().nullable(),
  note: z.string().nullish(),
});

/**
 * A variant in Shopify. The server sends only its ids for now; its name and price are read when it sends them, so
 * that a new price can say what each one costs before.
 */
const variant = z.object({ title: z.string().nullish(), price: z.number().nullish() });

const row = z.object({
  /** The SKU, or for a product without one its id in Shopify. */
  key: z.string(),
  sku: z.string().nullable(),
  title: z.string().nullable(),
  image: z.string().nullish(),
  type: z.string().nullish(),
  state: z.enum(['loss', 'below', 'no_cost', 'no_sku', 'ok', 'not_in_shopify']),
  inShopify: z.boolean(),
  products: z.array(z.object({ numericId: z.string() })),
  variants: z.array(variant),
  stock: z.number().nullable(),
  /** The lowest and the highest price among its variants. */
  price: z.number().nullable(),
  priceMax: z.number().nullable(),
  /** The crossed-out price in Shopify. */
  compareAt: z.number().nullable(),
  /** What Shopify has as its cost. */
  shopifyCost: z.number().nullable(),
  item: item.nullable(),
  calc: z
    .object({
      purchase: z.number(),
      total: z.number(),
      markup: z.number(),
      /** What the store's rules would ask for it. */
      price: z.number(),
      compareAt: z.number().nullable(),
    })
    .nullable(),
  margin: z.object({ amount: z.number().nullable(), pct: z.number().nullable() }).nullable(),
});

export const costingReply = z.object({
  /** False for the sample store. */
  live: z.boolean(),
  rules: rulesReply,
  rows: z.array(row),
  /** Every SKU in use, here or in Shopify. */
  skus: z.array(z.string()),
});
export const costSavedReply = z.object({ updatedVariants: z.number() });
export const costRemovedReply = z.object({ ok: z.literal(true) });
export const costsSentReply = z.object({ updated: z.number() });

export type Costing = z.infer<typeof costingReply>;
export type Rules = z.infer<typeof rulesReply>;
export type Category = Rules['categories'][number];
export type CostRow = z.infer<typeof row>;
export type CostItem = z.infer<typeof item>;
export type CostVariant = z.infer<typeof variant>;

export const COSTING = 'costing';

export const readCosting: StoreRead<Costing> = {
  name: COSTING,
  isSample: ({ live }) => !live,
  load: (token) => request('/api/costing', { schema: costingReply, token, timeoutMs: TIMEOUT_MS }),
};

export type CostDetails = {
  purchase: number;
  packaging: number;
  shipping: number;
  extras: Record<string, number>;
  markup: number | null;
  note: string;
  /** The product that is given this SKU, when it has none. */
  productId?: string;
  /** Shopify is always told the cost, but the price only on request. */
  applyPrice: boolean;
  price?: number;
  compareAtPrice?: number | null;
};

const costOf = (sku: string) => `/api/costing/items/${encodeURIComponent(sku)}`;

export const saveCost = (token: string, sku: string, details: CostDetails) =>
  request(costOf(sku), {
    schema: costSavedReply,
    method: 'PUT',
    token,
    body: details,
    timeoutMs: TIMEOUT_MS,
  });

export const removeCost = (token: string, sku: string) =>
  request(costOf(sku), { schema: costRemovedReply, method: 'DELETE', token, body: {} });

/** Shopify is told one cost after the other. */
const SEND_TIMEOUT_MS = 180_000;

export const sendCosts = (token: string) =>
  request('/api/costing/sync-costs', {
    schema: costsSentReply,
    token,
    body: {},
    timeoutMs: SEND_TIMEOUT_MS,
  });

/** The rules are saved as a whole. */
export const saveRules = (token: string, changed: Rules) =>
  request('/api/costing/rules', { schema: rulesReply, method: 'PUT', token, body: changed });
