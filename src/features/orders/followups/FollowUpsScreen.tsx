import { useRouter } from 'expo-router';
import { useState } from 'react';

import { StoreGate } from '@/features/auth';
import { EmptyState, Screen } from '@/shared/ui';

import type { Store } from '../create/store';
import type { StuckParcel } from '../detail/followup/message';
import { Outdated } from '../Outdated';
import { useOrders } from '../useOrders';
import { ParcelsLoading } from './ParcelsLoading';
import { PickParcels } from './PickParcels';
import { stuckByCourier } from './stuck';

function FollowUps({ store }: { store: Store }) {
  const router = useRouter();
  const { rows, error, generatedAt, refreshing, reload } = useOrders(store.id);
  const [courierId, setCourierId] = useState<string>();

  if (!rows) return <ParcelsLoading error={error} onRetry={() => void reload()} />;
  const couriers = stuckByCourier(rows);
  const courier = couriers.find(({ id }) => id === courierId) ?? couriers[0];
  // Stays the same when another courier comes first in a newer list.
  if (courier && courier.id !== courierId) setCourierId(courier.id);
  if (!courier) {
    return (
      <EmptyState
        title="Nothing to ask about now"
        message="A parcel you followed up shows here again when nothing happens for 24 hours."
      />
    );
  }

  const write = (parcels: StuckParcel[]) => {
    const tracking = parcels.map((parcel) => parcel.tracking).join(',');
    router.push({ pathname: '/follow-ups/write', params: { tracking } });
  };
  return (
    <>
      <Outdated error={error} generatedAt={generatedAt} timezone={store.timezone} />
      <PickParcels
        key={courier.id}
        couriers={couriers}
        courier={courier}
        onCourier={setCourierId}
        ready={!error && !refreshing}
        refreshing={refreshing}
        onRefresh={() => void reload()}
        onWrite={write}
      />
    </>
  );
}

/** The parcels to ask a courier about in one message. */
export function FollowUpsScreen() {
  const router = useRouter();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/orders'));

  return (
    <Screen title="Follow up" onBack={back}>
      <StoreGate>{(store) => <FollowUps key={store.id} store={store} />}</StoreGate>
    </Screen>
  );
}
