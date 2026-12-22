import { useToken } from '@/features/auth';
import { useStoreCheck } from '@/shared/api';

import { ordersApi } from './api';

/**
 * Without Shopify the server answers order reads from its sample store and may not say so, so the
 * dashboard is asked first, every time.
 */
export function useSampleCheck(storeId: string) {
  const token = useToken();
  const ofThisStore = useStoreCheck(storeId);

  return async (fresh: boolean) => {
    const { connections } = ofThisStore(await ordersApi.shopify(token, { fresh }));
    return (connections.orders ?? connections.shopify).status === 'demo';
  };
}
