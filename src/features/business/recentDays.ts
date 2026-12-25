import type { z } from 'zod';

import { request } from '@/shared/api';
import { addDays, dayIn } from '@/shared/format';

import type { StoreRead } from './useStoreRead';

/** Shopify shares no more than 60 days of orders with most stores, and would not say what is missing. */
export const recentDays = [7, 30, 60];

/** The first time, the server reads every order of these days from Shopify. */
const READ_TIMEOUT_MS = 90_000;

/**
 * The server's report on the last days, today included. Each page reads its own part of it, by the `name` and
 * the `schema` of that part.
 */
export function readRecent<
  T extends { storeId?: string; connections: { orders: { status: string } } },
>(
  { name, schema }: { name: string; schema: z.ZodType<T> },
  days: number,
  timezone: string,
): StoreRead<T> {
  const to = dayIn(timezone, new Date());
  const from = addDays(to, 1 - days);
  return {
    name: `${name}:${from}:${to}`,
    isSample: ({ connections }) => connections.orders.status === 'demo',
    load: (token, fresh) =>
      request(`/api/dashboard?from=${from}&to=${to}${fresh ? '&refresh=1' : ''}`, {
        schema,
        token,
        timeoutMs: READ_TIMEOUT_MS,
      }),
  };
}
