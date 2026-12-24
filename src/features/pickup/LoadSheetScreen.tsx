import { useRouter } from 'expo-router';
import { useState } from 'react';

import { StoreGate } from '@/features/auth';
import { EmptyState, Screen } from '@/shared/ui';

import { CourierPickup } from './CourierPickup';
import { useSheetCouriers } from './useSheetCouriers';

function Pickup({ store }: { store: { id: string; currency: string; timezone: string } }) {
  const couriers = useSheetCouriers();
  const [chosen, setChosen] = useState<string>();
  const courier = couriers.find(({ id }) => id === chosen) ?? couriers[0];

  if (!courier) {
    return (
      <EmptyState
        title="No load sheets"
        message="Connect PostEx or Leopards on the web dashboard to make load sheets."
      />
    );
  }
  return (
    <CourierPickup
      // What is ticked and made belongs to one courier.
      key={courier.id}
      store={store}
      courier={courier}
      couriers={couriers}
      onChooseCourier={setChosen}
    />
  );
}

/** The list a courier's rider signs when collecting parcels. */
export function LoadSheetScreen() {
  const router = useRouter();
  return (
    <Screen title="Load sheet" onBack={() => router.dismissTo('/')}>
      <StoreGate>{(store) => <Pickup store={store} />}</StoreGate>
    </Screen>
  );
}
