import { z } from 'zod';

import type { StoreRead } from '@/features/business';
import { request } from '@/shared/api';

const status = z.enum(['live', 'demo', 'error']);
const rate = z.number().nullable();

/** What a piece of advice is about, row by row. */
const table = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('campaigns'),
    rows: z.array(
      z.object({
        name: z.string(),
        status: z.string(),
        spend: z.number(),
        orders: z.number(),
        profit: z.number(),
        /** What came back for each one spent, counted in profit: below 1 loses money. */
        profitRoas: rate.optional(),
        /** What an order cost in ads, and what it earns before them. */
        cpa: rate.optional(),
        earns: rate.optional(),
      }),
    ),
  }),
  z.object({
    kind: z.literal('products'),
    rows: z.array(
      z.object({ title: z.string(), orders: z.number(), returnRate: rate, earns: z.number() }),
    ),
  }),
  z.object({
    kind: z.literal('cities'),
    rows: z.array(z.object({ name: z.string(), orders: z.number(), returnRate: rate })),
  }),
  z.object({
    kind: z.literal('channels'),
    rows: z.array(
      z.object({
        label: z.string(),
        orders: z.number(),
        returnRate: rate,
        profit: z.number(),
        /** Its orders come from ads. */
        paid: z.boolean(),
        spendKnown: z.boolean(),
      }),
    ),
  }),
]);

const evidence = z.union([
  z.object({ text: z.string() }),
  z.object({ label: z.string(), value: z.string(), note: z.string().optional() }),
]);
type Evidence = z.infer<typeof evidence>;

/** A line a newer server writes in another shape is left out, rather than the whole page. */
const evidenceLines = z
  .array(evidence.nullable().catch(null))
  .transform((lines) => lines.filter((line): line is Evidence => line !== null));

/** One thing to do, with the numbers it rests on. The words are the server's. */
const advice = z.object({
  id: z.string(),
  area: z.string(),
  title: z.string(),
  summary: z.string(),
  /** Roughly what it is worth. */
  impact: z.object({ monthly: z.number(), text: z.string() }).nullable(),
  /** How many orders it rests on, in a word. */
  confidence: z.string(),
  evidence: evidenceLines,
  // Not worth losing the advice for: a newer server may know other kinds.
  table: table.nullish().catch(null),
  actions: z.array(z.object({ text: z.string(), href: z.string().nullish() })),
});

/** An average month, for trying out what a change would do. */
const plan = z.object({
  orders: z.number(),
  aov: z.number(),
  deliveryRate: z.number(),
  productCostPct: z.number(),
  adPerOrder: z.number(),
  feeDelivered: z.number(),
  returnLoss: z.number(),
  /** What these figures leave out, such as cancelled orders, as one amount a month. */
  other: z.number().optional(),
});

export const strategyReply = z.object({
  connections: z.object({
    orders: status,
    adSpend: status,
    postex: status,
    /** `error` also when only the campaigns could not be read. */
    meta: status.optional(),
  }),
  /** The ad account's currency, null when Meta did not say it. Older servers do not send it. */
  metaAccount: z.object({ currency: z.string().nullable(), fx: z.number() }).nullish(),
  /** Couriers that did not answer while others did. Older servers do not say. */
  couriersSilent: z.array(z.string()).optional(),
  /** Later than asked, when Shopify does not share older orders. */
  countedFrom: z.string().optional(),
  headline: z.object({
    revenue: z.number(),
    spend: z.number(),
    profit: z.number().nullable(),
    profitMonth: z.number().nullable(),
    /** Orders still on the way. */
    pending: z.number(),
    /** What an order earns before ads, and what Meta costs for one. */
    afford: z.number().nullable(),
    metaCpa: z.number().nullable(),
  }),
  leaks: z.array(z.object({ key: z.string(), label: z.string(), amount: z.number() })),
  plays: z.array(advice),
  planner: plan.nullable(),
});

export type Strategy = z.infer<typeof strategyReply>;
export type Advice = z.infer<typeof advice>;
export type Table = z.infer<typeof table>;
export type Plan = z.infer<typeof plan>;

/** What advice is worth, unless that comes to nothing. */
export const worthOf = ({ impact }: Advice) =>
  impact && Math.round(impact.monthly) > 0 ? impact : null;

/** How many days back the server can look for its advice. */
export const strategyDays = [30, 60, 90];
const USUAL_DAYS = 60;
export const daysOf = (param?: string) =>
  strategyDays.find((days) => String(days) === param) ?? USUAL_DAYS;

/** The first time, the server reads every order of these days from Shopify. */
const READ_TIMEOUT_MS = 90_000;

export const readStrategy = (days: number): StoreRead<Strategy> => ({
  name: `strategy:${days}`,
  isSample: ({ connections }) => connections.orders === 'demo',
  waiting: 'The first read of your orders can take a minute. Later ones are quicker.',
  load: (token, fresh) =>
    request(`/api/strategy?days=${days}${fresh ? '&refresh=1' : ''}`, {
      schema: strategyReply,
      token,
      timeoutMs: READ_TIMEOUT_MS,
    }),
});
