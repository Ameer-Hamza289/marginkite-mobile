import { z } from 'zod';

import { request } from '@/shared/api';

// The server reads Shopify's products in several rounds.
const TIMEOUT_MS = 60_000;

const listed = z.object({
  numericId: z.string(),
  title: z.string(),
  /** ACTIVE, DRAFT or ARCHIVED; Shopify adds others over time. */
  status: z.string(),
  totalInventory: z.number().nullish(),
  /** False when Shopify does not count this product. */
  tracksInventory: z.boolean(),
  image: z.string().nullish(),
  variants: z.array(z.object({ price: z.number(), sku: z.string().nullish() })),
});
export const productsReply = z.array(listed);

const variant = z.object({
  id: z.string(),
  title: z.string(),
  price: z.number(),
  /** The price before a sale, which customers see crossed out. */
  compareAtPrice: z.number().nullish(),
  sku: z.string().nullish(),
  /** At the store's main location. Null when it is not kept there. */
  stock: z.number().nullish(),
  inventoryItemId: z.string().nullish(),
});
export const productReply = z.object({
  numericId: z.string(),
  title: z.string(),
  status: z.string(),
  adminUrl: z.string().nullish(),
  media: z.array(z.object({ url: z.string().nullish() })),
  tracked: z.boolean(),
  /** Whether customers can still order it when none is left. */
  continueSelling: z.boolean(),
  /** Only the first 100 variants came. */
  tooManyVariants: z.boolean(),
  variants: z.array(variant),
});
export const changedReply = z.object({ ok: z.literal(true) });

export type ListedProduct = z.infer<typeof listed>;
export type Product = z.infer<typeof productReply>;
export type Variant = Product['variants'][number];

/** The server reads no more than this many, the ones changed last. */
export const MOST_PRODUCTS = 300;

const PRODUCTS = 'products';
export const productsKey = (storeId: string) => [PRODUCTS, storeId];

export const readProducts = {
  name: PRODUCTS,
  load: async (token: string) => {
    const products = await request('/api/products', {
      schema: productsReply,
      token,
      timeoutMs: TIMEOUT_MS,
    });
    return { products };
  },
};

export const readProduct = (id: string) => ({
  name: `product/${id}`,
  load: (token: string) =>
    request(`/api/products/${encodeURIComponent(id)}`, {
      schema: productReply,
      token,
      timeoutMs: TIMEOUT_MS,
    }),
});

export type ProductChange =
  | { status: 'ACTIVE' | 'DRAFT' }
  | {
      variantId?: string;
      price?: number;
      compareAtPrice?: number | null;
      inventoryItemId?: string;
      stock?: number;
    };

/** Each change says what the value becomes, so making it twice does no harm. */
export const changeProduct = (token: string, id: string, change: ProductChange) =>
  request(`/api/products/${encodeURIComponent(id)}`, {
    schema: changedReply,
    method: 'PATCH',
    token,
    body: change,
    timeoutMs: TIMEOUT_MS,
  });

export type NewProduct = {
  title: string;
  descriptionHtml: string;
  productType: string;
  tags: string[];
  status: 'ACTIVE' | 'DRAFT';
  /** Whether Shopify counts its stock. */
  tracked: boolean;
  options: { name: string; values: string[] }[];
  /** One for each combination of the values, or a single one without values. */
  variants: {
    values: string[];
    price: number;
    compareAtPrice: number | null;
    cost: number | null;
    stock: number | null;
    sku: string;
  }[];
  media: { base64: string; mimeType: string; filename: string }[];
};

export const addedReply = z.object({ id: z.string(), title: z.string() });

// The server passes the photos on to Shopify one by one.
const SERVER_NEEDS_MS = 180_000;
/** On a slow connection, 50 kB in a second. */
const LETTERS_PER_MS = 50;

const timeToSend = ({ media }: NewProduct) =>
  SERVER_NEEDS_MS + media.reduce((sum, { base64 }) => sum + base64.length, 0) / LETTERS_PER_MS;

export const addProduct = (token: string, product: NewProduct, requestId: string) =>
  request('/api/products/full', {
    schema: addedReply,
    token,
    body: product,
    headers: { 'Idempotency-Key': requestId },
    timeoutMs: timeToSend(product),
  });
