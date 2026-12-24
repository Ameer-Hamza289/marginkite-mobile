import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StoreGate } from '@/features/auth';
import { spacing } from '@/shared/theme';
import { Button, EmptyState, ErrorState, LoadingState, Screen } from '@/shared/ui';

import type { Store } from '../create/store';
import { useContacts } from '../detail/followup/contacts';
import { messageTo } from '../detail/followup/message';
import { MessageForm } from '../detail/followup/MessageForm';
import { useMarkFollowedUp } from '../detail/followup/useMarkFollowedUp';
import { WasItSent } from '../detail/followup/WasItSent';
import { Line, Section } from '../detail/Section';
import { useOrders } from '../useOrders';
import { ParcelsLoading } from './ParcelsLoading';
import { changedSince, type CourierParcels, parcelsInWords, stuckByCourier } from './stuck';

type FormProps = {
  store: Store;
  courier: CourierParcels;
  /** The orders the message is no longer right about. */
  changed: string[];
  ready: boolean;
  onDone: () => void;
};

/** One message about several parcels of a courier. */
function WriteToCourier({ store, courier, changed, ready, onDone }: FormProps) {
  const { bottom } = useSafeAreaInsets();
  const { data: contacts, error, refetch } = useContacts(store.id);
  const mark = useMarkFollowedUp(store.id, courier.parcels, onDone);
  // While they are being marked, the difference is the mark itself.
  const isOutdated = changed.length > 0 && !mark.isPending;
  const what = parcelsInWords(courier.parcels.length);

  if (!contacts) {
    if (error) return <ErrorState message={error.message} onRetry={() => void refetch()} />;
    return <LoadingState label="Writing the message" />;
  }
  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: spacing.lg + bottom }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      {isOutdated ? (
        <Section title="There is other news now">
          <Line tone="warning">{`About ${changed.join(', ')}.`}</Line>
          <Button label="Start again with the latest" variant="secondary" onPress={onDone} />
        </Section>
      ) : null}
      <MessageForm
        title={`${what} · ${courier.name}`}
        courier={courier.id}
        contacts={contacts}
        written={messageTo(courier.parcels, contacts, store)}
        ready={ready && !isOutdated}
        afterwards={(channel) => <WasItSent what={what} mark={mark} channel={channel} />}
      />
    </ScrollView>
  );
}

type Props = { store: Store; tracking: string[]; onDone: () => void };

function WriteFollowUp({ store, tracking, onDone }: Props) {
  const { rows, error, refreshing, reload } = useOrders(store.id);
  const couriers = rows && stuckByCourier(rows, tracking);
  // Kept as it was when the page opened: the message is about that news.
  const [written, setWritten] = useState(couriers?.[0]);
  if (!written && couriers?.[0]) setWritten(couriers[0]);

  if (!couriers) return <ParcelsLoading error={error} onRetry={() => void reload()} />;
  if (!written) {
    return <EmptyState title="Nothing to ask about now" message="These parcels moved on." />;
  }
  const now = couriers.flatMap(({ parcels }) => parcels);
  return (
    <WriteToCourier
      store={store}
      courier={written}
      changed={changedSince(written.parcels, now)}
      ready={!error && !refreshing}
      onDone={onDone}
    />
  );
}

/** Asks a courier about the chosen parcels in one message. */
export function WriteFollowUpScreen() {
  const router = useRouter();
  const { tracking = '' } = useLocalSearchParams<{ tracking?: string }>();
  const toParcels = () => router.dismissTo('/follow-ups');

  return (
    <Screen title="Follow up" onBack={toParcels}>
      <StoreGate>
        {(store) => (
          <WriteFollowUp
            key={store.id}
            store={store}
            tracking={tracking.split(',')}
            onDone={toParcels}
          />
        )}
      </StoreGate>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingTop: 0, gap: spacing.md },
});
