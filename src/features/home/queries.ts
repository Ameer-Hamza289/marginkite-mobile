import { type QueryKey, useQuery, useQueryClient } from '@tanstack/react-query';

import { useSession } from '@/features/auth';
import { apiError } from '@/shared/api';
import { dayIn } from '@/shared/format';

import { homeApi } from './api';
import type { Dashboard } from './schemas';
import { useStoreDay } from './useStoreDay';

export type Store = { id: string; currency: string; timezone: string };

/** A read that can also be asked for again from the server itself, past its cache. */
function useReloadable<T>(
  queryKey: QueryKey,
  read: (fresh: boolean) => Promise<T>,
  enabled = true,
) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey, queryFn: () => read(false), enabled });

  const reload = () =>
    enabled
      ? queryClient
          .fetchQuery({ queryKey, queryFn: () => read(true), staleTime: 0, retry: false })
          // The failure is kept on the query, where its card shows it.
          .catch(() => undefined)
      : Promise.resolve();

  return { ...query, reload };
}

function useToken() {
  const { state } = useSession();
  return state.status === 'signedIn' ? state.token : '';
}

/** The server answers for whichever store the session is on, which may no longer be the one shown. */
function useStoreCheck(store: Store) {
  const queryClient = useQueryClient();
  return <T extends { storeId?: string }>(reply: T): T => {
    if (reply.storeId === undefined || reply.storeId === store.id) return reply;
    void queryClient.invalidateQueries({ queryKey: ['me'] });
    throw apiError('refused', 'Your open store changed. Pull down to reload.');
  };
}

/** A phone set to the wrong date would otherwise show another day's figures as today's. */
function checkDay(reply: Dashboard, day: string, timezone: string): Dashboard {
  if (dayIn(timezone, new Date(reply.generatedAt)) === day) return reply;
  throw apiError(
    'refused',
    "Check the date and time on this phone: they do not match MarginKite's.",
  );
}

/** The figures of today, the store's today. */
export function useToday(store: Store) {
  const token = useToken();
  const ofThisStore = useStoreCheck(store);
  const day = useStoreDay(store.timezone);
  return useReloadable(['dashboard', store.id, day], async (fresh) =>
    checkDay(ofThisStore(await homeApi.dashboard(token, { day, fresh })), day, store.timezone),
  );
}

export function useLast30Days(store: Store) {
  const token = useToken();
  const ofThisStore = useStoreCheck(store);
  return useReloadable(['dashboard', store.id, '30-days'], async (fresh) =>
    ofThisStore(await homeApi.dashboard(token, { fresh })),
  );
}

/**
 * Counts of the store's waiting orders. Without Shopify the server counts the orders of its sample
 * store, so nothing is asked until the dashboard has said the orders are real.
 */
export function useTaskCounts(store: Store, orders: 'live' | 'demo' | 'error' | undefined) {
  const token = useToken();
  const ofThisStore = useStoreCheck(store);
  return useReloadable(
    ['task-counts', store.id, orders],
    async (fresh) => ofThisStore(await homeApi.taskCounts(token, { fresh })),
    orders !== undefined && orders !== 'demo',
  );
}
