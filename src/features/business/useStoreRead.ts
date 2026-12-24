import { useToken } from '@/features/auth';
import { useSampleCheck } from '@/features/orders';
import { useReloadable, useStoreCheck } from '@/shared/api';

/** What a page is about: its own name in the cache, and how the server is asked for it. */
export type StoreRead<T> = {
  name: string;
  load: (token: string, fresh: boolean) => Promise<T & { storeId?: string }>;
};

/**
 * Reads something about the store. Null when Shopify is not connected: the server then answers with invented
 * figures, which must not be taken for the store's own.
 */
export function useStoreRead<T>(storeId: string, { name, load }: StoreRead<T>) {
  const token = useToken();
  const isSample = useSampleCheck(storeId);
  const ofThisStore = useStoreCheck(storeId);

  return useReloadable<T | null>([name, storeId], async (fresh) =>
    (await isSample(fresh)) ? null : ofThisStore(await load(token, fresh)),
  );
}
