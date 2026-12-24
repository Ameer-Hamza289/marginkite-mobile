import { useLocalSearchParams, useRouter } from 'expo-router';

import { StoreGate } from '@/features/auth';
import { EmptyState, ErrorState, LoadingState, Screen } from '@/shared/ui';

import { Outdated } from '../Outdated';
import { inStage, isStage, matches, type Stage } from '../rules';
import { useOrders } from '../useOrders';
import { PickOrders } from './PickOrders';
import { useRun } from './run';
import { RunCard } from './RunCard';
import { tasksFor } from './tasks';
import { useSeveralOrders } from './useSeveralOrders';

type Store = { id: string; currency: string; timezone: string };

type Props = { store: Store; stage: Stage; search: string };

function SeveralOrders({ store, stage, search }: Props) {
  const { rows, sample, error, generatedAt, refreshing, reload } = useOrders(store.id);
  const { start, starting, stop, forget } = useSeveralOrders(store.id);
  const run = useRun(store.id);

  if (run) return <RunCard run={run} onStop={stop} onClose={forget} />;
  if (sample) {
    return (
      <EmptyState
        title="Shopify is not connected"
        icon="link-outline"
        message="Connect Shopify on the web dashboard to see your orders."
      />
    );
  }
  if (!rows) {
    if (error)
      return (
        <ErrorState
          title="Could not load your orders"
          message={error.message}
          onRetry={() => void reload()}
        />
      );
    return <LoadingState label="Loading your orders" shape="list" />;
  }
  return (
    <>
      <Outdated error={error} generatedAt={generatedAt} timezone={store.timezone} />
      <PickOrders
        rows={rows.filter((row) => inStage(row, stage) && matches(row, search))}
        tasks={tasksFor(stage)}
        currency={store.currency}
        ready={!error && !refreshing}
        starting={starting}
        onStart={start}
      />
    </>
  );
}

/** Does the next step for several orders of a stage in one go. */
export function SeveralOrdersScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ stage?: string; search?: string }>();
  const stage: Stage = isStage(params.stage) ? params.stage : 'to_confirm';
  const back = () => (router.canGoBack() ? router.back() : router.replace('/orders'));

  return (
    <Screen title="Several orders" onBack={back}>
      <StoreGate>
        {(store) => <SeveralOrders store={store} stage={stage} search={params.search ?? ''} />}
      </StoreGate>
    </Screen>
  );
}
