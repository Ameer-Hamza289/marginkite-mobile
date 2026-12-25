import { type QueryClient, type QueryKey, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiError } from './errors';

/** Whether what was read under the key before may stay on screen while the new key loads. */
export type KeepShown = (previousKey: QueryKey) => boolean;

/** Resolves once no read of the key is under way, whether those reads succeed or not. */
async function readsUnderWay(queryClient: QueryClient, queryKey: QueryKey) {
  const query = queryClient.getQueryCache().find({ queryKey, exact: true });
  while (query?.promise && query.state.fetchStatus === 'fetching') {
    await query.promise.catch(() => undefined);
  }
}

/**
 * Reads now, keeping the answer or the failure on the query. A read under way is waited for, neither
 * joined nor cancelled: it may have started too early, or be answered from the server's cache, and once
 * cancelled it hands whoever waits on it, such as the check before a change, the answer from before.
 */
export async function readOnceTheOtherReadsEnd<T>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  read: () => Promise<T>,
) {
  await readsUnderWay(queryClient, queryKey);
  return queryClient.fetchQuery({ queryKey, queryFn: read, staleTime: 0, retry: false });
}

/** A read that can also be asked for again from the server itself, past its cache. */
export function useReloadable<T>(
  queryKey: QueryKey,
  read: (fresh: boolean) => Promise<T>,
  enabled = true,
  keepShown?: KeepShown,
) {
  const queryClient = useQueryClient();
  const shownBefore = <D>(previous: D | undefined, previousQuery?: { queryKey: QueryKey }) =>
    previousQuery && keepShown?.(previousQuery.queryKey) ? previous : undefined;
  const query = useQuery({
    queryKey,
    queryFn: () => read(false),
    enabled,
    placeholderData: keepShown ? shownBefore : undefined,
  });

  /** Asks the server now, past its cache, and fails when it cannot be read. */
  const readNow = () => readOnceTheOtherReadsEnd(queryClient, queryKey, () => read(true));
  const reload = async () => {
    // The failure is kept on the query, where the screen shows it.
    if (enabled) await readNow().catch(() => undefined);
  };

  return { ...query, reload, readNow };
}

/** The server answers for whichever store the session is on, which may no longer be the one shown. */
export function useStoreCheck(storeId: string) {
  const queryClient = useQueryClient();
  return <T extends { storeId?: string }>(reply: T): T => {
    if (reply.storeId === undefined || reply.storeId === storeId) return reply;
    void queryClient.invalidateQueries({ queryKey: ['me'] });
    throw apiError('refused', 'Your open store changed. Pull down to reload.');
  };
}
