import { useToken } from '@/features/auth';
import { useReloadable, useStoreCheck } from '@/shared/api';

import { ordersApi } from './api';

/** Whether the store's orders come from Shopify ('live'), its sample store ('demo') or neither. */
function useShopifyStatus(storeId: string) {
  const token = useToken();
  const ofThisStore = useStoreCheck(storeId);
  const query = useReloadable(['shopify', storeId], async (fresh) =>
    ofThisStore(await ordersApi.shopify(token, { fresh })),
  );
  const connections = query.data?.connections;
  return { ...query, status: connections && (connections.orders ?? connections.shopify).status };
}

/**
 * The store's orders. Without Shopify the server answers with the orders of its sample store, so they
 * are asked for only once the dashboard has said they are real.
 */
export function useOrders(storeId: string) {
  const token = useToken();
  const ofThisStore = useStoreCheck(storeId);
  const shopify = useShopifyStatus(storeId);
  const real = shopify.status !== undefined && shopify.status !== 'demo';
  // The status is part of the key: rows read before Shopify was connected are never shown after.
  const orders = useReloadable(
    ['orders', storeId, shopify.status],
    async (fresh) => ofThisStore(await ordersApi.list(token, { fresh })),
    real,
  );
  const { data } = orders;

  return {
    sample: shopify.status === 'demo' || data?.sample === true,
    rows: real ? data?.rows : undefined,
    generatedAt: data?.generatedAt,
    error: orders.error ?? (data ? null : shopify.error),
    refreshing: shopify.isRefetching || orders.isRefetching,
    reload: () => Promise.all([shopify.reload(), orders.reload()]),
  };
}
