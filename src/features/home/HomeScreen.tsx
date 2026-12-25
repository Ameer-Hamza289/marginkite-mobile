import { type Me, mayOpen, StoreGate } from '@/features/auth';
import { StockDesk } from '@/features/stock';
import { Screen } from '@/shared/ui';

import { StoreHome } from './StoreHome';

type Props = { store: NonNullable<Me['store']>; reloadStore: () => unknown };

function RoleHome(props: Props) {
  return mayOpen(props.store.role, 'orders') ? <StoreHome {...props} /> : <StockDesk {...props} />;
}

export function HomeScreen() {
  return (
    <Screen title="Home">
      <StoreGate>
        {(store, reloadStore) => <RoleHome store={store} reloadStore={reloadStore} />}
      </StoreGate>
    </Screen>
  );
}
