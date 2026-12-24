import { useRouter } from 'expo-router';
import { type ComponentRef, useEffect, useRef } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StoreGate } from '@/features/auth';
import { spacing } from '@/shared/theme';
import { ErrorState, LoadingState, Screen } from '@/shared/ui';

import { OutcomeNotice } from '../detail/actions/OutcomeNotice';
import { useLastOutcome } from '../detail/actions/useOutcome';
import { CreateForm } from './CreateForm';
import { REFUSED, UNCLEAR } from './useCreateOrder';
import { useSetup } from './useSetup';

type Store = { id: string; currency: string };

function NewOrder({ store }: { store: Store }) {
  const { data: setup, error, refetch } = useSetup(store.id);
  const { bottom } = useSafeAreaInsets();
  const body = useRef<ComponentRef<typeof ScrollView>>(null);
  const unclear = useLastOutcome(store.id, UNCLEAR);
  const refused = useLastOutcome(store.id, REFUSED);

  // The button that led to the notice is at the end of the page.
  const reportedAt = Math.max(unclear.outcome?.at ?? 0, refused.outcome?.at ?? 0);
  useEffect(() => {
    if (reportedAt) body.current?.scrollTo({ y: 0, animated: false });
  }, [reportedAt]);

  if (!setup) {
    if (error) return <ErrorState message={error.message} onRetry={() => void refetch()} />;
    return <LoadingState label="Loading your products" />;
  }
  return (
    <ScrollView
      ref={body}
      contentContainerStyle={[styles.content, { paddingBottom: spacing.lg + bottom }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      {[refused, unclear].map(({ outcome, dismiss }) =>
        outcome ? (
          <OutcomeNotice key={outcome.result} outcome={outcome} onDismiss={dismiss} />
        ) : null,
      )}
      <CreateForm store={store} setup={setup} />
    </ScrollView>
  );
}

/** Takes an order from a customer who called or wrote. */
export function NewOrderScreen() {
  const router = useRouter();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/orders'));

  return (
    <Screen title="New order" onBack={back}>
      <StoreGate>{(store) => <NewOrder key={store.id} store={store} />}</StoreGate>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingTop: 0, gap: spacing.md },
});
