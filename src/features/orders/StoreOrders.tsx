import { EmptyState, ErrorState, LoadingState } from '@/shared/ui';

import { NewOrderNotices } from './create/NewOrderNotices';
import { OrderList } from './OrderList';
import { Outdated } from './Outdated';
import { useOrders } from './useOrders';

type Store = { id: string; currency: string; timezone: string };

export function StoreOrders({ store, reloadStore }: { store: Store; reloadStore: () => unknown }) {
  const { rows, sample, error, generatedAt, refreshing, reload } = useOrders(store.id);
  const refresh = () => {
    void reloadStore();
    void reload();
  };

  if (sample) {
    return (
      <EmptyState
        title="Shopify is not connected"
        icon="link-outline"
        message="Connect Shopify on the web dashboard to see your orders."
        action={{ label: 'Check again', onPress: refresh }}
      />
    );
  }
  if (!rows) {
    if (error)
      return (
        <ErrorState title="Could not load your orders" message={error.message} onRetry={refresh} />
      );
    return <LoadingState label="Loading your orders" shape="list" />;
  }

  return (
    <>
      <Outdated error={error} generatedAt={generatedAt} timezone={store.timezone} />
      <OrderList
        storeId={store.id}
        notices={<NewOrderNotices store={store} />}
        rows={rows}
        currency={store.currency}
        timezone={store.timezone}
        refreshing={refreshing}
        onRefresh={refresh}
      />
    </>
  );
}
