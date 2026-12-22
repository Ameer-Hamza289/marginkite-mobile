import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';

import { useToken } from '@/features/auth';
import { useReloadable, useStoreCheck } from '@/shared/api';

import { ordersApi } from './api';
import type { OrderRow } from './schemas';

const STALE_MS = 60_000;

type Orders = { sample: boolean; rows: OrderRow[]; generatedAt?: string };

/**
 * One read of the store's orders. Without Shopify the server answers with the orders of its sample
 * store and may not say so, so the dashboard is asked first, every time.
 */
function useReadOrders(storeId: string) {
  const token = useToken();
  const ofThisStore = useStoreCheck(storeId);

  return async (fresh: boolean): Promise<Orders> => {
    const { connections } = ofThisStore(await ordersApi.shopify(token, { fresh }));
    if ((connections.orders ?? connections.shopify).status === 'demo') {
      return { sample: true, rows: [] };
    }
    const reply = ofThisStore(await ordersApi.list(token, { fresh }));
    return { sample: reply.sample === true, rows: reply.rows, generatedAt: reply.generatedAt };
  };
}

/** Reads again when the screen is opened after a while: tabs stay mounted behind one another. */
function useRefetchOnReturn(updatedAt: number, refetch: () => unknown) {
  const latest = useRef({ updatedAt, refetch });
  useEffect(() => {
    latest.current = { updatedAt, refetch };
  });

  useFocusEffect(
    useCallback(() => {
      const { updatedAt: at, refetch: again } = latest.current;
      if (at && Date.now() - at > STALE_MS) again();
    }, []),
  );
}

export function useOrders(storeId: string) {
  const read = useReadOrders(storeId);
  const orders = useReloadable(['orders', storeId], read);
  useRefetchOnReturn(orders.dataUpdatedAt, () => orders.refetch());
  const { data } = orders;

  return {
    sample: data?.sample === true,
    rows: data?.rows,
    generatedAt: data?.generatedAt,
    error: orders.error,
    refreshing: orders.isRefetching,
    reload: orders.reload,
  };
}
