import { z } from 'zod';

const text = z.string().nullish();

/** The parcels a courier's rider still has to collect. */
export const pickupReply = z.array(
  z.object({
    tracking: z.string(),
    order: text,
    customer: text,
    city: text,
    /** What the rider collects from the customer; nothing for a paid order. */
    cod: z.number().nullish(),
    status: text,
  }),
);

export type Parcel = z.infer<typeof pickupReply>[number];
