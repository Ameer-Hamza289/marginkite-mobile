import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { StoreGate } from '@/features/auth';
import { EmptyState, Screen } from '@/shared/ui';

import type { Store } from '../create/store';
import { Outdated } from '../Outdated';
import { useOrders } from '../useOrders';
import { ParcelsLoading } from './ParcelsLoading';
import { type CourierParcels, stuckByCourier } from './stuck';
import { WriteToCourier } from './WriteToCourier';

type Props = { store: Store; tracking: string[]; onDone: () => void };

function WriteFollowUp({ store, tracking, onDone }: Props) {
  const { rows, error, refreshing, reload } = useOrders(store.id);
  // Kept as it was once the orders were read: the message is about that news.
  const [written, setWritten] = useState<CourierParcels>();
  const courier = written ?? (rows && stuckByCourier(rows, tracking)[0]);
  if (!written && courier) setWritten(courier);

  if (!rows) return <ParcelsLoading error={error} onRetry={() => void reload()} />;
  if (!courier) {
    return <EmptyState title="Nothing to ask about now" message="These parcels moved on." />;
  }
  return (
    <>
      <Outdated error={error} timezone={store.timezone} />
      <WriteToCourier
        store={store}
        courier={courier}
        rows={rows}
        ready={!error && !refreshing}
        refreshing={refreshing}
        onRefresh={() => void reload()}
        onDone={onDone}
      />
    </>
  );
}

/** Asks a courier about the chosen parcels in one message. */
export function WriteFollowUpScreen() {
  const router = useRouter();
  const { tracking } = useLocalSearchParams<{ tracking?: string | string[] }>();
  const chosen = String(tracking ?? '');
  const toParcels = () => router.dismissTo('/follow-ups');

  return (
    <Screen title="Follow up" onBack={toParcels}>
      <StoreGate>
        {(store) => (
          <WriteFollowUp
            key={`${store.id} ${chosen}`}
            store={store}
            tracking={chosen.split(',')}
            onDone={toParcels}
          />
        )}
      </StoreGate>
    </Screen>
  );
}
