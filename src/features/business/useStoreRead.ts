import { useQueryClient } from '@tanstack/react-query';

import { useToken } from '@/features/auth';
import { useSampleCheck } from '@/features/orders';
import { useReloadable, useStoreCheck } from '@/shared/api';

/** What a page is about: its own name in the cache, and how the server is asked for it. */
export type StoreRead<T> = {
  name: string;
  load: (token: string, fresh: boolean) => Promise<T & { storeId?: string }>;
  /** For a reply that tells by itself that it is invented, which saves asking for that first. */
  isSample?: (reply: T) => boolean;
  /** Said while it is first read, for a read that can take long, instead of "Loading". */
  waiting?: string;
};

/**
 * Reads something about the store. Null when Shopify is not connected: the server then answers with invented
 * figures, which must not be taken for the store's own.
 */
export function useStoreRead<T>(storeId: string, read: StoreRead<T>) {
  const token = useToken();
  const checkSample = useSampleCheck(storeId);
  const ofThisStore = useStoreCheck(storeId);

  const queryClient = useQueryClient();
  const queryKey = [read.name, storeId];

  const query = useReloadable<T | null>(queryKey, async (fresh) => {
    if (!read.isSample && (await checkSample(fresh))) return null;
    const reply = ofThisStore(await read.load(token, fresh));
    return read.isSample?.(reply) ? null : reply;
  });
  /** Shows a change that was just saved, before it is read again. */
  const update = (change: (data: T) => T) =>
    queryClient.setQueryData<T | null>(queryKey, (data) => (data ? change(data) : data));
  return { ...query, update };
}
