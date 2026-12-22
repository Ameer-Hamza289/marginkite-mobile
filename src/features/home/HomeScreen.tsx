import { StoreGate } from '@/features/auth';
import { Screen } from '@/shared/ui';

import { StoreHome } from './StoreHome';

export function HomeScreen() {
  return (
    <Screen title="Home">
      <StoreGate>
        {(store, reloadStore) => <StoreHome store={store} reloadStore={reloadStore} />}
      </StoreGate>
    </Screen>
  );
}
