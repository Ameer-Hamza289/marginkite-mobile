import { authApi, useToken } from '@/features/auth';
import { useStoreCheck } from '@/shared/api';

/**
 * Without Shopify the server answers order reads from its sample store and may not say so, so it is asked
 * first, every time, whether Shopify is connected.
 */
export function useSampleCheck(storeId: string) {
  const token = useToken();
  const ofThisStore = useStoreCheck(storeId);

  return async () => {
    const { store, connections } = await authApi.me(token);
    ofThisStore({ storeId: store?.id });
    return !connections?.shopify.connected;
  };
}
