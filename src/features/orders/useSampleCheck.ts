import { useOpenStore } from '@/features/auth';

/**
 * Without Shopify the server answers order reads from its sample store and may not say so, so it is asked
 * first, every time, whether Shopify is connected.
 */
export function useSampleCheck(storeId: string) {
  const openStore = useOpenStore(storeId);
  return async () => !(await openStore()).connections?.shopify.connected;
}
