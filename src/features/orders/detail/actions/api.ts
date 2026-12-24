import { randomUUID } from 'expo-crypto';
import { z } from 'zod';

import { request } from '@/shared/api';

import type { Parcel } from '../booking/fields';
import { type LabelPurchase, type PriceRequest, pricesReply } from '../booking/label/api';
import type { Cancellation } from '../cancel/changes';

// Rebooking talks to Shopify and the courier several times. Giving up early would hide a real outcome.
const ACTION_TIMEOUT_MS = 90_000;

const codFix = z.object({ courierName: z.string(), parcel: z.number() }).nullish();
export const done = z.object({ ok: z.literal(true) });
/** What is left to collect after a change to the price or to what is paid. */
export const amountsReply = z.object({ outstanding: z.number(), codFix });
export const rebookReply = z.object({
  tracking: z.string(),
  cod: z.number(),
  fulfillError: z.string().nullish(),
});
export const addressReply = z.object({
  check: z.object({ ok: z.boolean(), reasons: z.array(z.string()) }).nullish(),
});
export const serviceReply = z.object({
  autoBook: z.boolean(),
  settings: z.object({ notifyCustomer: z.boolean().nullish() }).nullish(),
});

/**
 * Android's network code may send a request again by itself when the connection drops. The server does a
 * change with the same id once, and answers the repeat with the first result.
 */
const onceOnly = () => ({ 'Idempotency-Key': randomUUID() });

export const bookReply = z.object({
  tracking: z.string(),
  courierName: z.string(),
  /** The carrier and its service, when a label was bought. */
  service: z.string().nullish(),
  fulfilled: z.boolean(),
  fulfillError: z.string().nullish(),
});
export const fulfillReply = z.object({ tracking: z.string() });
export const cancelReply = z.object({
  results: z.array(z.string()),
  /** Shopify has not finished cancelling yet. */
  pending: z.boolean().nullish(),
});
export const reattemptReply = z.object({ tracking: z.string(), warning: z.string().nullish() });

export type Booking = Parcel & {
  courier: string;
  cityConfirmed: true;
  /** What the rider collects. */
  invoicePayment: number;
  /** The unclear try the person was told about. The server does not book over one they have not seen. */
  afterUnclear?: string;
};
export type Advance = { amount: number; method: string };
export type NewAddress = { address1: string; address2: string; city: string };

/** The changes one order can get. `id` is the number at the end of Shopify's id. */
export function orderActionsApi(token: string, id: string) {
  const change = <T>(
    name: string,
    schema: z.ZodType<T>,
    body: object = {},
    headers?: Record<string, string>,
  ) =>
    request(`/api/ops/orders/${id}/${name}`, {
      schema,
      token,
      body,
      headers,
      timeoutMs: ACTION_TIMEOUT_MS,
    });

  return {
    confirm: (on: boolean) => change('confirm', done, { on }),
    advance: (advance: Advance) => change('advance', amountsReply, advance, onceOnly()),
    rebook: () => change('rebook', rebookReply, {}, onceOnly()),
    book: (booking: Booking) => change('book', bookReply, booking, onceOnly()),
    /** Buys nothing, so it may be asked as often as needed. */
    prices: (parcel: PriceRequest) => change('rates', pricesReply, parcel),
    buyLabel: (purchase: LabelPurchase) => change('book', bookReply, purchase, onceOnly()),
    /** Books what is in Shopify, with the courier the server picks. It refuses when something is unclear. */
    bookAsSaved: () => change('book', bookReply, {}, onceOnly()),
    /** Without a number the server uses the one of the parcel it knows. */
    fulfill: (tracking?: string) =>
      change('fulfill', fulfillReply, tracking ? { tracking } : {}, onceOnly()),
    // `cancelPostex` is the server's name for cancelling the parcels, whichever courier has them.
    // It cancels nothing unless all of `parcels` can be.
    cancel: (cancellation: Cancellation, parcels: string[]) =>
      change('cancel', cancelReply, { ...cancellation, cancelPostex: true, parcels }, onceOnly()),
    /** Leaves the order as it is. Needs no id: a parcel already cancelled just stays cancelled. */
    cancelParcel: (tracking: string) => change('cancel-shipment', done, { tracking }),
    reattempt: (remarks: string) => change('reattempt', reattemptReply, { remarks }, onceOnly()),
    address: (address: NewAddress) => change('address', addressReply, address),
    // Need no id: a coupon that is already off just stays off.
    removeCoupon: (code: string) => change('remove-coupon', amountsReply, { code }),
    putCouponBack: (code: string) => change('remove-coupon', amountsReply, { code, undo: true }),
    addressOk: () => change('address-ok', done),
  };
}

export type OrderActionsApi = ReturnType<typeof orderActionsApi>;

export const readService = (token: string) =>
  request('/api/ops/service', { schema: serviceReply, token });
