import { z } from 'zod';

import { bookReply } from '../detail/actions/api';
import { couriersReply } from '../detail/booking/schemas';

const variant = z.object({
  id: z.string(),
  /** Empty for a product that comes in one kind. */
  title: z.string(),
  price: z.number(),
  sku: z.string().nullish(),
  /** Null when Shopify does not count it. */
  stock: z.number().nullish(),
});

const discount = z.object({
  code: z.string(),
  kind: z.enum(['percent', 'amount', 'shipping']),
  value: z.number(),
});

/** What the store has to make an order from. */
export const setupReply = z.object({
  products: z.array(
    z.object({ title: z.string(), image: z.string().nullish(), variants: z.array(variant) }),
  ),
  discounts: z.object({
    /** False when Shopify does not let the codes be read. */
    available: z.boolean(),
    codes: z.array(discount.extend({ summary: z.string().nullish(), allItems: z.boolean() })),
  }),
  methods: z.array(z.string()),
  couriers: couriersReply,
});

export const createdReply = z.object({
  order: z.object({
    numericId: z.string(),
    name: z.string(),
    total: z.number(),
    outstanding: z.number(),
  }),
  /** What was recorded as paid. */
  advance: z.number(),
  booking: bookReply.nullable(),
  /** Why the order, which does exist, was not booked. */
  bookError: z.string().nullable(),
});

export type Setup = z.infer<typeof setupReply>;
export type Discount = z.infer<typeof discount>;
export type KnownDiscount = Setup['discounts']['codes'][number];
export type Created = z.infer<typeof createdReply>;
