import { useToken } from '@/features/auth';
import { useReloadable, useStoreCheck } from '@/shared/api';

import { ordersApi } from '../api';
import { useSampleCheck } from '../useSampleCheck';
import type { OrderDetail } from './schemas';

export const orderKey = (storeId: string, id: string) => ['order', storeId, id];

/** Reads an order, or `null` when the store has no Shopify and the server would invent one. */
export function useReadOrders(storeId: string) {
  const token = useToken();
  const ofThisStore = useStoreCheck(storeId);
  const isSample = useSampleCheck(storeId);

  return async (id: string): Promise<OrderDetail | null> => {
    // The cached dashboard is enough to know this, and rebuilding it is slower than reading the order.
    if (await isSample(false)) return null;
    return ofThisStore(await ordersApi.detail(token, id));
  };
}

export function useReadOrder(storeId: string, id: string) {
  const read = useReadOrders(storeId);
  return () => read(id);
}

export function useOrder(storeId: string, id: string) {
  return useReloadable(orderKey(storeId, id), useReadOrder(storeId, id));
}
