import { StoreGate } from '@/features/auth';
import { Screen } from '@/shared/ui';

import { StoreOrders } from './StoreOrders';

export function OrdersScreen() {
  return (
    <Screen title="Orders">
      <StoreGate>
        {(store, reloadStore) => <StoreOrders store={store} reloadStore={reloadStore} />}
      </StoreGate>
    </Screen>
  );
}
