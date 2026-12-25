import { useQueryClient } from '@tanstack/react-query';

import { useToken } from '@/features/auth';
import { useSampleCheck } from '@/features/orders';
import { ApiError, type KeepShown, useReloadable, useStoreCheck } from '@/shared/api';

/** What a page is about: its own name in the cache, and how the server is asked for it. */
export type StoreRead<T> = {
  name: string;
  load: (token: string, fresh: boolean) => Promise<T & { storeId?: string }>;
  /** For a reply that tells by itself that it is invented, which saves asking for that first. */
  isSample?: (reply: T) => boolean;
  /** Shown and said while it is first read, for a read that can take long, instead of "Loading". */
  waiting?: string;
  /**
   * Keeps the last read of the same store on screen while one of another name loads, such as other days.
   * Its data must then say what it is of, as the page's own choice already names the new one.
   */
  keepShown?: boolean;
};

/** Where a read is kept, so that every screen asking for it shares one answer. */
export const storeReadKey = (storeId: string, name: string) => [name, storeId];

/** Asks the server for it, as null when Shopify is not connected. */
export function useStoreLoad<T>(storeId: string, read: StoreRead<T>) {
  const token = useToken();
  const isSampleStore = useSampleCheck(storeId);
  const ofThisStore = useStoreCheck(storeId);

  const loadReply = async (fresh: boolean) => {
    try {
      return await read.load(token, fresh);
    } catch (error) {
      // Someone whose only store was taken away gets a reply that fits no page. Then this says so.
      if (error instanceof ApiError && error.kind === 'bad-reply') await isSampleStore();
      throw error;
    }
  };

  return async (fresh: boolean): Promise<T | null> => {
    if (!read.isSample && (await isSampleStore())) return null;
    const reply = ofThisStore(await loadReply(fresh));
    if (!read.isSample) return reply;
    if (read.isSample(reply)) return null;
    // The server answers about another store to someone who was taken off this one, and may not say so.
    if (reply.storeId === undefined) await isSampleStore();
    return reply;
  };
}

/**
 * Reads something about the store. Null when Shopify is not connected: the server then answers with invented
 * figures, which must not be taken for the store's own.
 */
export function useStoreRead<T>(storeId: string, read: StoreRead<T>) {
  const load = useStoreLoad(storeId, read);
  const queryClient = useQueryClient();
  const queryKey = storeReadKey(storeId, read.name);

  // Never another store's figures under this one's name.
  const isSameStore: KeepShown = (previousKey) => previousKey[1] === storeId;
  const query = useReloadable<T | null>(
    queryKey,
    load,
    true,
    read.keepShown ? isSameStore : undefined,
  );
  /** Shows a change that was just saved, before it is read again. */
  const update = (change: (data: T) => T) =>
    queryClient.setQueryData<T | null>(queryKey, (data) => (data ? change(data) : data));
  return { ...query, update };
}
