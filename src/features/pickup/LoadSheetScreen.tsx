import { useRouter } from 'expo-router';
import { useState } from 'react';

import { StoreGate } from '@/features/auth';
import { Card, ChoiceList, EmptyState, Screen } from '@/shared/ui';

import { CourierPickup } from './CourierPickup';
import { useSheetCouriers } from './useSheetCouriers';

type Props = {
  store: { id: string; currency: string; timezone: string };
  reloadStore: () => unknown;
};

function Pickup({ store, reloadStore }: Props) {
  const couriers = useSheetCouriers();
  const [chosen, setChosen] = useState<string>();
  const courier = couriers.find(({ id }) => id === chosen) ?? couriers[0];

  if (!courier) {
    return (
      <EmptyState
        title="No load sheets"
        icon="document-text-outline"
        message="Connect PostEx or Leopards on the web dashboard to make load sheets."
      />
    );
  }
  const choice =
    couriers.length > 1 ? (
      <Card title="Courier">
        <ChoiceList choices={couriers} chosen={courier.id} onChoose={setChosen} />
      </Card>
    ) : null;
  return (
    // What is ticked belongs to one courier.
    <CourierPickup
      key={courier.id}
      store={store}
      courier={courier}
      choice={choice}
      reloadStore={reloadStore}
    />
  );
}

/** The list a courier's rider signs when collecting parcels. */
export function LoadSheetScreen() {
  const router = useRouter();
  return (
    <Screen title="Load sheet" onBack={() => router.dismissTo('/')}>
      <StoreGate area="orders">
        {(store, reloadStore) => <Pickup store={store} reloadStore={reloadStore} />}
      </StoreGate>
    </Screen>
  );
}
