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

  /** Asks the server now, past its cache, and fails when it cannot be read. */
  const readNow = () =>
    queryClient.fetchQuery({ queryKey, queryFn: () => read(true), staleTime: 0, retry: false });
  const reload = () =>
    enabled
      ? // The failure is kept on the query, where the screen shows it.
        readNow().catch(() => undefined)
      : Promise.resolve();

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
