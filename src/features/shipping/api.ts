import { z } from 'zod';

import { costFigures, courierState, sourceState } from '@/features/business';
import { request } from '@/shared/api';

/** How the parcels of one courier turned out: all of them, or those to one city or province. */
const result = z.object({
  courier: z.string(),
  parcels: z.number(),
  /** Not delivered or returned yet, whether picked up or not. */
  onTheWay: z.number(),
  finished: z.number(),
  deliveryRate: z.number().nullable(),
  returnRate: z.number().nullable(),
  avgFee: z.number().nullable(),
  daysToDeliver: z.number().nullable(),
  daysToPay: z.number().nullable(),
  /** Before ads, which cost the same whichever courier carries the parcel. */
  profitPerOrder: z.number().nullable(),
  /** Too few finished parcels say nothing about the next ones. */
  enough: z.boolean(),
});

export const shippingReport = z.object({
  storeId: z.string().optional(),
  connections: z.object({
    orders: sourceState,
    postex: courierState,
  }),
  kpis: z.object({
    ...costFigures,
    deliveredAmt: z.number(),
    deliveredCount: z.number(),
    returnedCount: z.number(),
    returnRate: z.number().nullable(),
    deliveryRate: z.number().nullable(),
    transitAmt: z.number(),
    transitCount: z.number(),
    /** Booked, but not picked up yet. */
    unbookedCount: z.number().default(0),
    fees: z.number(),
  }),
  scorecard: z.object({
    couriers: z.array(result),
    cities: z.array(result.extend({ city: z.string() })),
    regions: z.array(result.extend({ region: z.string() })),
    callouts: z.array(z.object({ tone: z.string(), text: z.string() })),
  }),
  /** The couriers' own words for where parcels are. */
  statuses: z.array(
    z.object({
      status: z.string(),
      group: z.string().nullish(),
      count: z.number(),
      amount: z.number(),
    }),
  ),
});

export const trackReply = z.object({
  /** Missing on a server that does not say yet. */
  storeId: z.string().optional(),
  status: z.string().nullish(),
  city: z.string().nullish(),
  amount: z.number().nullish(),
  courier: z.string().nullish(),
  history: z.array(z.object({ message: z.string().nullish(), at: z.string().nullish() })).nullish(),
});

export type ShippingReport = z.infer<typeof shippingReport>;
export type Result = z.infer<typeof result>;
export type TrackedParcel = z.infer<typeof trackReply>;

/** What a courier's tracking number can look like, as the server takes it. */
export const isTrackingNumber = (text: string) => /^[\w-]{6,40}$/.test(text);

export const track = (token: string, number: string) =>
  request(`/api/couriers/track/${number}`, { schema: trackReply, token });
