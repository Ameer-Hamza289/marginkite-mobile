import { type Me, mayOpen, StoreGate } from '@/features/auth';
import { EmptyState, Screen } from '@/shared/ui';

import { StoreHome } from './StoreHome';

type Props = { store: NonNullable<Me['store']>; reloadStore: () => unknown };

function RoleHome(props: Props) {
  if (mayOpen(props.store.role, 'orders')) return <StoreHome {...props} />;
  return (
    <EmptyState
      title="Your stock is on the web for now"
      message="The app does not have the pages for inventory managers yet. Open MarginKite on the web to see your stock and supplies."
    />
  );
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
