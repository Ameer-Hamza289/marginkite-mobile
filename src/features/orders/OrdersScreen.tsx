import { useRouter } from 'expo-router';

import { StoreGate, useMayOpen } from '@/features/auth';
import { Button, Screen } from '@/shared/ui';

import { StoreOrders } from './StoreOrders';

export function OrdersScreen() {
  const router = useRouter();
  const add = useMayOpen('orders') ? (
    <Button
      label="New order"
      icon="add"
      variant="quiet"
      onPress={() => router.push('/new-order')}
    />
  ) : undefined;
  return (
    <Screen title="Orders" action={add}>
      <StoreGate area="orders">
        {(store, reloadStore) => <StoreOrders store={store} reloadStore={reloadStore} />}
      </StoreGate>
    </Screen>
  );
}
