import { useRouter } from 'expo-router';
import { type ComponentRef, useEffect, useRef } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StoreGate } from '@/features/auth';
import { spacing } from '@/shared/theme';
import { EmptyState, ErrorState, LoadingState, Screen } from '@/shared/ui';

import { useLastOutcome } from '../detail/actions/useOutcome';
import { CreateForm } from './CreateForm';
import { NewOrderNotices } from './NewOrderNotices';
import type { Store } from './store';
import { useUnfinished } from './unfinished';
import { REFUSED, useIsCreating } from './useCreateOrder';
import { useSetup } from './useSetup';

/** Changes when there is a new notice at the top of the page. */
function useNews({ id }: Store) {
  const refused = useLastOutcome(id, REFUSED).outcome?.at;
  const unfinished = useUnfinished(id).at(-1);
  const isCreating = useIsCreating(id);
  return isCreating ? '' : [refused, unfinished?.id, unfinished?.reason].filter(Boolean).join();
}

function NewOrder({ store }: { store: Store }) {
  const { data: setup, error, refetch } = useSetup(store.id);
  const { bottom } = useSafeAreaInsets();
  const body = useRef<ComponentRef<typeof ScrollView>>(null);

  // The button that led to the notice is at the end of the page.
  const news = useNews(store);
  useEffect(() => {
    if (news) body.current?.scrollTo({ y: 0, animated: false });
  }, [news]);

  if (!setup) {
    if (error) {
      return (
        <ErrorState
          title="Could not load your products"
          message={error.message}
          onRetry={() => void refetch()}
        />
      );
    }
    return <LoadingState label="Loading your products" />;
  }
  return (
    <ScrollView
      ref={body}
      contentContainerStyle={[styles.content, { paddingBottom: spacing.lg + bottom }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <NewOrderNotices store={store} />
      <CreateForm store={store} setup={setup} />
    </ScrollView>
  );
}

// The server takes every address for one in Pakistan, and the form asks for no state or postal code.
const TAKES_ORDERS_IN = 'PKR';
const elsewhere = (
  <EmptyState
    title="Only for stores in Pakistan"
    message="MarginKite cannot take an order for an address in another country yet. Create it in Shopify."
  />
);

/** Takes an order from a customer who called or wrote. */
export function NewOrderScreen() {
  const router = useRouter();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/orders'));

  return (
    <Screen title="New order" onBack={back}>
      <StoreGate area="orders">
        {(store) =>
          store.currency === TAKES_ORDERS_IN ? <NewOrder key={store.id} store={store} /> : elsewhere
        }
      </StoreGate>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingTop: 0, gap: spacing.md },
});
