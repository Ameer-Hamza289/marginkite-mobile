import { type Me, useToken } from '@/features/auth';
import { apiError, useReloadable, useStoreCheck } from '@/shared/api';
import { dayIn } from '@/shared/format';

import { homeApi } from './api';
import type { Dashboard } from './schemas';
import { useStoreDay } from './useStoreDay';

export type Store = NonNullable<Me['store']>;

/** A phone set to the wrong date would otherwise show another day's figures as today's. */
function checkDay(reply: Dashboard, day: string, timezone: string): Dashboard {
  if (dayIn(timezone, new Date(reply.generatedAt)) === day) return reply;
  throw apiError(
    'refused',
    "Check the date and time on this phone: they do not match MarginKite's.",
  );
}

/** The figures of today, the store's today. */
export function useToday(store: Store, isAllowed: boolean) {
  const token = useToken();
  const ofThisStore = useStoreCheck(store.id);
  const day = useStoreDay(store.timezone);
  return useReloadable(
    ['dashboard', store.id, day],
    async (fresh) =>
      checkDay(ofThisStore(await homeApi.dashboard(token, { day, fresh })), day, store.timezone),
    isAllowed,
  );
}

export function useLast30Days(store: Store, isAllowed: boolean) {
  const token = useToken();
  const ofThisStore = useStoreCheck(store.id);
  return useReloadable(
    ['dashboard', store.id, '30-days'],
    async (fresh) => ofThisStore(await homeApi.dashboard(token, { fresh })),
    isAllowed,
  );
}

/**
 * Counts of the store's waiting orders. Without Shopify the server counts the orders of its sample
 * store, so nothing is asked until the dashboard has said the orders are real. For a person who may not
 * open the dashboard that is left to the reply itself, which says so on every server with such roles.
 */
export function useTaskCounts(store: Store, orders: 'live' | 'demo' | 'error' | undefined) {
  const token = useToken();
  const ofThisStore = useStoreCheck(store.id);
  return useReloadable(
    ['task-counts', store.id, orders],
    async (fresh) => ofThisStore(await homeApi.taskCounts(token, { fresh })),
    orders !== undefined && orders !== 'demo',
  );
}
