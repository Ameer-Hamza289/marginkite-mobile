import { z } from 'zod';

import type { LabelParcel } from './fields';

const price = z.object({
  /** Names the carrier and service when the label is bought. */
  key: z.string(),
  carrier: z.string(),
  service: z.string(),
  price: z.number(),
  currency: z.string(),
  /** How long the carrier expects to take. */
  days: z.number().nullish(),
});

/** What the carriers ask for one parcel, the cheapest first. */
export const pricesReply = z.object({
  rates: z.array(price),
  /** The one the store's own rule would take. */
  pick: z.string(),
  rule: z.enum(['cheapest', 'fastest']).catch('cheapest'),
});

export type Price = z.infer<typeof price>;
export type Prices = z.infer<typeof pricesReply>;

export type PriceRequest = LabelParcel & {
  courier: string;
  /** What the carrier collects from the customer. */
  invoicePayment: number;
  /** The store's, which the amount is in. The carrier may price the label in another. */
  invoiceCurrency: string;
};

export type LabelPurchase = PriceRequest & {
  /** The key of the price the person agreed to, and how much that was. */
  rate: string;
  maxPrice: number;
  /** The unclear try the person was told about. */
  afterUnclear?: string;
};
