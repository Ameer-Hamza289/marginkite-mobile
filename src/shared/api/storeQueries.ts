import { type QueryKey, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiError } from './errors';

/** Whether what was read under the key before may stay on screen while the new key loads. */
export type KeepShown = (previousKey: QueryKey) => boolean;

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
  const readNow = async () => {
    // A read that is under way would be joined, and that one may be answered from the server's cache.
    await queryClient.cancelQueries({ queryKey, exact: true });
    return queryClient.fetchQuery({
      queryKey,
      queryFn: () => read(true),
      staleTime: 0,
      retry: false,
    });
  };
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
