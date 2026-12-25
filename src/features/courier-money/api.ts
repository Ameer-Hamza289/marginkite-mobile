import { z } from 'zod';

import { request } from '@/shared/api';

// The server first asks every courier for its newest parcels.
const TIMEOUT_MS = 60_000;

const day = z.string().nullish();

const problem = z.object({
  /** `part` is paid in part, `short` is called paid although some is missing. */
  kind: z.enum(['short', 'late', 'part']),
  name: z.string(),
  tracking: z.string(),
  order: z.string().nullish(),
  cod: z.number(),
  paid: z.number(),
  missing: z.number(),
  deliveredOn: day,
  /** Since it was delivered. */
  days: z.number().nullish(),
});

const payout = z.object({
  courier: z.string(),
  name: z.string(),
  date: z.string(),
  parcels: z.number(),
  returns: z.number(),
  cod: z.number(),
  fees: z.number(),
  tax: z.number(),
  expected: z.number(),
  /** What the store says reached its bank. */
  received: z.number().nullable(),
  diff: z.number().nullable(),
});

export const moneyReply = z.object({
  couriers: z.array(z.object({ id: z.string(), name: z.string(), owed: z.number() })),
  problems: z.array(problem),
  payouts: z.array(payout),
  lateDays: z.number(),
  totals: z.object({
    owed: z.number(),
    owedCount: z.number(),
    /** What is owed, after the fees and tax still to come off. */
    net: z.number(),
    late: z.number(),
    lateAmt: z.number(),
    short: z.number(),
    shortAmt: z.number(),
  }),
  tax: z.object({ rate: z.number(), since: z.string(), codPaid: z.number(), withheld: z.number() }),
  /** Connected couriers that do not say what they paid out. */
  noPayoutData: z.array(z.string()),
});

export const savedReply = z.object({ ok: z.literal(true) });

export type CourierMoney = z.infer<typeof moneyReply>;
export type Problem = CourierMoney['problems'][number];
export type Payout = CourierMoney['payouts'][number];

export const readMoney = {
  name: 'courier-money',
  waiting: 'Asking your couriers, this can take a minute',
  load: (token: string) =>
    request('/api/cod', { schema: moneyReply, token, timeoutMs: TIMEOUT_MS }),
};

/** Keeps what reached the bank; null forgets it. Doing so twice changes nothing. */
export const saveReceived = (token: string, { courier, date }: Payout, amount: number | null) =>
  request('/api/cod/payouts', {
    schema: savedReply,
    method: 'PUT',
    token,
    body: { courier, date, amount },
  });
