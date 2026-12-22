import { useToken } from '@/features/auth';
import { useReloadable, useStoreCheck } from '@/shared/api';

import { ordersApi } from '../api';
import { useSampleCheck } from '../useSampleCheck';
import type { OrderDetail } from './schemas';

/** One order, or `null` when the store has no Shopify and the server would invent one. */
export function useOrder(storeId: string, id: string) {
  const token = useToken();
  const ofThisStore = useStoreCheck(storeId);
  const isSample = useSampleCheck(storeId);

  return useReloadable<OrderDetail | null>(['order', storeId, id], async () => {
    // The cached dashboard is enough to know this, and rebuilding it is slower than reading the order.
    if (await isSample(false)) return null;
    return ofThisStore(await ordersApi.detail(token, id));
  });
}
