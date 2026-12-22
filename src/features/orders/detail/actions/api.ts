import { z } from 'zod';

import { request } from '@/shared/api';

// Rebooking talks to Shopify and the courier several times. Giving up early would hide a real outcome.
const ACTION_TIMEOUT_MS = 90_000;

const codFix = z.object({ courierName: z.string(), parcel: z.number() }).nullish();
const done = z.object({ ok: z.literal(true) });
const advanceReply = z.object({ outstanding: z.number(), codFix });
const rebookReply = z.object({
  tracking: z.string(),
  cod: z.number(),
  fulfillError: z.string().nullish(),
});
const addressReply = z.object({
  check: z.object({ ok: z.boolean(), reasons: z.array(z.string()) }).nullish(),
});
const serviceReply = z.object({
  autoBook: z.boolean(),
  settings: z.object({ notifyCustomer: z.boolean().nullish() }).nullish(),
});

export type Advance = { amount: number; method: string };
export type NewAddress = { address1: string; address2: string; city: string };

/** The changes one order can get. `id` is the number at the end of Shopify's id. */
export function orderActionsApi(token: string, id: string) {
  const change = <T>(name: string, schema: z.ZodType<T>, body: object = {}) =>
    request(`/api/ops/orders/${id}/${name}`, {
      schema,
      token,
      body,
      timeoutMs: ACTION_TIMEOUT_MS,
    });

  return {
    confirm: (on: boolean) => change('confirm', done, { on }),
    advance: (advance: Advance) => change('advance', advanceReply, advance),
    rebook: () => change('rebook', rebookReply),
    address: (address: NewAddress) => change('address', addressReply, address),
    addressOk: () => change('address-ok', done),
  };
}

export type OrderActionsApi = ReturnType<typeof orderActionsApi>;

export const readService = (token: string) =>
  request('/api/ops/service', { schema: serviceReply, token });
