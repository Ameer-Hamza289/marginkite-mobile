import { z } from 'zod';

const text = z.string().nullish();

const payload = z.object({
  customerName: text,
  customerPhone: text,
  deliveryAddress: text,
  cityName: text,
  // The address in parts, for couriers that ship to any country.
  street1: text,
  street2: text,
  state: text,
  zip: text,
  country: text,
  bookingWeight: z.number(),
  items: z.number(),
  transactionNotes: text,
});

/** What the server prepared for booking the order with one courier, or why it could not. */
export const bookingDraft = z.object({
  courier: text,
  courierName: text,
  error: text,
  issues: z.array(z.string()).nullish(),
  city: z.object({ city: text, confidence: z.string(), candidates: z.array(z.string()) }).nullish(),
  payload: payload.nullish(),
  /** The courier sells labels, at prices of the moment. */
  rates: z.boolean().nullish(),
  /** What the courier takes. It cuts a longer address and books a lighter parcel at the minimum weight. */
  limits: z.object({ address: z.number().nullish(), minWeight: z.number().nullish() }).nullish(),
  recommendation: z.object({ courier: text, reason: text }).nullish(),
});

export type BookingDraft = z.infer<typeof bookingDraft>;

export const citiesReply = z.array(z.string());

export const couriersReply = z.array(z.object({ id: z.string(), name: z.string() }));
export type Courier = z.infer<typeof couriersReply>[number];
