import { z } from 'zod';

import { request } from '@/shared/api';

const repeat = z.object({
  every: z.enum(['week', 'month', 'year']),
  /** The last day it can fall on. */
  until: z.string().nullish(),
});
const expense = z.object({
  id: z.string(),
  /** The first day, for one that repeats. */
  date: z.string(),
  item: z.string(),
  category: z.string(),
  amount: z.number(),
  note: z.string().nullish(),
  repeat: repeat.nullish(),
});

/** An expense on one day. One that repeats is here once for each day it fell on. */
const entry = expense.extend({
  /** The repeating expense that this day belongs to. */
  seriesId: z.string().nullish(),
  /** Read from Meta Ads, so it cannot be changed. */
  auto: z.boolean().nullish(),
  /** Entered by hand for a month that Meta reports by itself, so it does not count. */
  superseded: z.boolean().nullish(),
});
const recurring = expense.extend({ next: z.string().nullable(), ended: z.boolean(), repeat });
const sales = z.object({ amount: z.number(), orders: z.number() });

export const expensesReply = z.object({
  items: z.array(entry),
  recurring: z.array(recurring),
  categories: z.array(z.string()),
  /** From the newest (YYYY-MM) to that of the first expense. */
  months: z.array(z.string()),
  /** By month. Null when Shopify did not answer. */
  sales: z.record(z.string(), sales).nullable(),
  metaConnected: z.boolean(),
  metaError: z.string().nullable(),
});
export const expenseSavedReply = z.object({ id: z.string() });
export const doneReply = z.object({ ok: z.literal(true) });

export type Expenses = z.infer<typeof expensesReply>;
export type Entry = z.infer<typeof entry>;
export type Recurring = z.infer<typeof recurring>;
export type Expense = z.infer<typeof expense>;
export type Repeat = z.infer<typeof repeat>;

const EXPENSES = 'expenses';
/** Every month since the first expense is read from Shopify and Meta when the server has not done so lately. */
const READ_TIMEOUT_MS = 90_000;

export const readExpenses = {
  name: EXPENSES,
  load: (token: string, fresh: boolean): Promise<Expenses> =>
    request(fresh ? '/api/expenses?refresh=1' : '/api/expenses', {
      schema: expensesReply,
      token,
      timeoutMs: READ_TIMEOUT_MS,
    }),
};
/** The reads that a change to an expense makes old. */
export const aboutExpenses = [EXPENSES];

export type ExpenseBody = {
  date: string;
  item: string;
  category: string;
  amount: number;
  note: string;
  repeat: { every: Repeat['every']; until: string | null } | null;
};
/** Which days of a repeating expense a change is for: all, or those from this month on. */
export type Scope = 'all' | 'future';

const pathOf = (id: string) => `/api/expenses/${encodeURIComponent(id)}`;
/** The id lets the server do it once, however often the request arrives. */
const once = (requestId: string) => ({ 'Idempotency-Key': requestId });

export const addExpense = (token: string, body: ExpenseBody, requestId: string) =>
  request('/api/expenses', { schema: expenseSavedReply, token, body, headers: once(requestId) });

export const saveExpense = (
  token: string,
  id: string,
  body: ExpenseBody & { scope: Scope },
  requestId: string,
) =>
  request(pathOf(id), {
    schema: expenseSavedReply,
    method: 'PUT',
    token,
    body,
    headers: once(requestId),
  });

export const stopExpense = (token: string, id: string) =>
  request(`${pathOf(id)}/stop`, { schema: doneReply, token, body: {} });

export const deleteExpense = (token: string, id: string) =>
  request(pathOf(id), { schema: doneReply, method: 'DELETE', token, body: {} });
