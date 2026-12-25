import { z } from 'zod';

import type { StoreRead } from '@/features/business';
import { request } from '@/shared/api';

import type { Comparison } from './periods';

const figures = z.object({
  orders: z.number(),
  cancelled: z.number(),
  revenue: z.number(),
  aov: z.number().nullable(),
  delivered: z.number(),
  returned: z.number(),
  /** Still on the way. */
  pending: z.number(),
  returnRate: z.number().nullable(),
  /** Without Meta Ads this is not what the store spent, and `profit` has it taken off. */
  spend: z.number(),
  adsLive: z.boolean(),
  profit: z.number().nullable(),
  /** What orders earned before ads, for each 1 spent on them. */
  poas: z.number().nullable(),
  /** Missing on a server that does not say yet. */
  couriersLive: z.boolean().optional(),
  /** Couriers that did not answer, by name. */
  couriersSilent: z.array(z.string()).optional(),
  /** Later than asked, when Shopify does not share older orders. */
  countedFrom: z.string().optional(),
});

const channel = z.object({
  key: z.string(),
  label: z.string(),
  /** Its orders come from ads. */
  paid: z.boolean(),
  spendKnown: z.boolean(),
  orders: z.number(),
  revenue: z.number(),
  returnRate: z.number().nullable(),
  spend: z.number().nullable(),
  profit: z.number(),
});

export const periodReply = figures.extend({
  generatedAt: z.string(),
  /** By day, or by hour for a single day. */
  series: z.array(z.object({ label: z.string(), revenue: z.number(), orders: z.number() })),
  /** Only those that sold best. */
  products: z.array(z.object({ title: z.string(), qty: z.number(), revenue: z.number() })),
  cities: z.array(
    z.object({ name: z.string(), orders: z.number(), returnRate: z.number().nullable() }),
  ),
  channels: z.array(channel),
});

/** A period from before the orders that Shopify shares. */
const hiddenPeriod = z.object({ hidden: z.literal(true), orderHistoryFrom: z.string() });

const month = z.object({ month: z.string(), partial: z.boolean() });
export const monthsReply = z.object({
  /** From the oldest to the newest, which is still going on. */
  months: z.array(
    z.union([
      month.extend({ hidden: z.literal(true) }),
      month.extend({ error: z.string() }),
      month.extend(figures.shape),
    ]),
  ),
  orderHistoryFrom: z.string().nullable(),
});

export type Figures = z.infer<typeof figures>;
export type PeriodStats = z.infer<typeof periodReply>;
export type HiddenPeriod = z.infer<typeof hiddenPeriod>;

export const isHiddenPeriod = (stats: PeriodStats | HiddenPeriod): stats is HiddenPeriod =>
  'hidden' in stats;

export type Channel = z.infer<typeof channel>;
export type Months = z.infer<typeof monthsReply>;
export type Month = Months['months'][number];

/** The first time, the server reads every order of the period from Shopify. */
const READ_TIMEOUT_MS = 90_000;

function readPeriod(token: string, { from, to }: Period, fresh: boolean) {
  const path = `/api/stats/period?from=${from}&to=${to}${fresh ? '&refresh=1' : ''}`;
  const schema = z.union([hiddenPeriod, periodReply]);
  return request(path, { schema, token, timeoutMs: READ_TIMEOUT_MS });
}

export type Period = { from: string; to: string };
export type Compared = {
  now: PeriodStats | HiddenPeriod;
  before: PeriodStats | HiddenPeriod;
  /** What the figures are of, which is still the last choice while another is read. */
  comparison: Comparison;
};

export const readCompared = (comparison: Comparison): StoreRead<Compared> => {
  const { now, before } = comparison;
  return {
    name: `stats:${now.from}:${now.to}:${before.from}:${before.to}`,
    keepShown: true,
    load: async (token, fresh) => {
      const periods = [now, before].map((period) => readPeriod(token, period, fresh));
      const [nowStats, beforeStats] = await Promise.all(periods);
      return { now: nowStats!, before: beforeStats!, comparison };
    },
  };
};

export const readMonths = (count: number): StoreRead<Months> => ({
  name: `months:${count}`,
  load: (token, fresh) =>
    request(`/api/monthly?months=${count}${fresh ? '&refresh=1' : ''}`, {
      schema: monthsReply,
      token,
      timeoutMs: READ_TIMEOUT_MS,
    }),
});
