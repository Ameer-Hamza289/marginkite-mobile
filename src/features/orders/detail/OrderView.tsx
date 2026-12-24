import type { ReactNode } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { StoreGate } from '@/features/auth';
import { EmptyState, ErrorState, LoadingState, Screen } from '@/shared/ui';

import { Outdated } from '../Outdated';
import type { OrderDetail } from './schemas';
import { useOrder } from './useOrder';

export type OrderContext = {
  order: OrderDetail;
  id: string;
  storeId: string;
  currency: string;
  timezone: string;
  /** The order on screen is the latest: read without error and not being read again. */
  ready: boolean;
  refreshing: boolean;
  onRefresh: () => void;
};

type Store = { id: string; currency: string; timezone: string };
type Render = (context: OrderContext) => ReactNode;

function Loaded({ store, id, children }: { store: Store; id: string; children: Render }) {
  const query = useOrder(store.id, id);
  const { data, error } = query;
  const onRefresh = () => void query.reload();

  const ready = !query.isFetching && !error;

  if (data === null) {
    return (
      <EmptyState
        title="Shopify is not connected"
        icon="link-outline"
        message="Connect Shopify on the web dashboard to see your orders."
        action={{ label: 'Check again', onPress: onRefresh }}
      />
    );
  }
  if (!data) {
    if (error)
      return (
        <ErrorState title="Could not load the order" message={error.message} onRetry={onRefresh} />
      );
    return <LoadingState label="Loading the order" shape="page" />;
  }

  const { currency, timezone } = store;
  const refreshing = query.isRefetching;
  const context = { order: data, id, storeId: store.id, currency, timezone };
  return (
    <>
      <Outdated error={error} timezone={timezone} />
      {children({ ...context, ready, refreshing, onRefresh })}
    </>
  );
}

/** The frame the order's screens share: way back, the read and its states. */
export function OrderView({ title, children }: { title: string; children: Render }) {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/orders'));

  return (
    <Screen title={title} onBack={back}>
      {/^\d+$/.test(id) ? (
        <StoreGate>
          {(store) => (
            <Loaded store={store} id={id}>
              {children}
            </Loaded>
          )}
        </StoreGate>
      ) : (
        <EmptyState
          title="Order not found"
          icon="search-outline"
          message="Open it from the order list."
        />
      )}
    </Screen>
  );
}
