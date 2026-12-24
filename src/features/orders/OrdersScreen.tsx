import { useRouter } from 'expo-router';

import { StoreGate } from '@/features/auth';
import { Button, Screen } from '@/shared/ui';

import { StoreOrders } from './StoreOrders';

export function OrdersScreen() {
  const router = useRouter();
  const add = (
    <Button
      label="New order"
      icon="add"
      variant="quiet"
      onPress={() => router.push('/new-order')}
    />
  );
  return (
    <Screen title="Orders" action={add}>
      <StoreGate>
        {(store, reloadStore) => <StoreOrders store={store} reloadStore={reloadStore} />}
      </StoreGate>
    </Screen>
  );
}
