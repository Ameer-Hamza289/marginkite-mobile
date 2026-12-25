import { type QueryKey, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiError } from './errors';

/** A read that can also be asked for again from the server itself, past its cache. */
export function useReloadable<T>(
  queryKey: QueryKey,
  read: (fresh: boolean) => Promise<T>,
  enabled = true,
) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey, queryFn: () => read(false), enabled });

  const reload = async () => {
    if (!enabled) return;
    // A read that is under way would be joined, and that one may be answered from the server's cache.
    await queryClient.cancelQueries({ queryKey, exact: true });
    await queryClient
      .fetchQuery({ queryKey, queryFn: () => read(true), staleTime: 0, retry: false })
      // The failure is kept on the query, where the screen shows it.
      .catch(() => undefined);
  };

  return { ...query, reload };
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
