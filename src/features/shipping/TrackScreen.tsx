import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { StoreGate, useMayOpen, useMe, useToken } from '@/features/auth';
import { ApiError, useStoreCheck } from '@/shared/api';
import { money, whenText } from '@/shared/format';
import { spacing } from '@/shared/theme';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  FigureRow,
  LoadingState,
  Screen,
  Text,
  TextField,
  Timeline,
  useAnnounce,
} from '@/shared/ui';

import { isTrackingNumber, track, type TrackedParcel } from './api';

type Store = { id: string; currency: string; timezone: string };

/** The owner should know whose account answered, even for a courier this app has no name for. */
function useCourierName(id: string | null | undefined) {
  const couriers = useMe().data?.couriers ?? [];
  return couriers.find((courier) => courier.id === id)?.name ?? id;
}

function Parcel({ parcel, store }: { parcel: TrackedParcel; store: Store }) {
  const { status, city, amount } = parcel;
  const courier = useCourierName(parcel.courier);
  const newestFirst = (parcel.history ?? []).toReversed();
  const now = new Date();
  return (
    <>
      <Card title={status || 'Status unknown'} icon="cube-outline">
        {courier ? <FigureRow label="Courier" value={courier} /> : null}
        {city ? <FigureRow label="City" value={city} /> : null}
        {amount ? (
          <FigureRow label="Cash on delivery" value={money(amount, store.currency)} />
        ) : null}
      </Card>
      <Card title="Scans" icon="time-outline">
        {newestFirst.length ? (
          <Timeline
            entries={newestFirst.map(({ message, at }) => ({
              text: message ?? '',
              when: at ? whenText(store.timezone, at, now) : 'Time unknown',
            }))}
          />
        ) : (
          <Text color="textMuted">No scans yet</Text>
        )}
      </Card>
    </>
  );
}

type Search = { number: string; count: number };

const notFound = 'No parcel has this number. Check the label.';

/** A number no courier knows cannot be found by asking again; a courier that did not answer can. */
function TrackFailure({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const isUnknown = error instanceof ApiError && error.status === 404;
  useAnnounce(isUnknown ? notFound : undefined);
  if (isUnknown) {
    return <EmptyState icon="search-outline" title="Parcel not found" message={notFound} />;
  }
  const didNotAnswer = error instanceof ApiError && error.kind === 'server';
  return (
    <ErrorState
      title={didNotAnswer ? 'The courier did not answer' : 'Could not track this parcel'}
      message={error.message}
      onRetry={onRetry}
    />
  );
}

function Found({ search, store }: { search: Search; store: Store }) {
  const token = useToken();
  // A lookup made with another store's courier account must not show under this one.
  const ofThisStore = useStoreCheck(store.id);
  const { data, error, isFetching, refetch } = useQuery({
    // Each search asks anew, as old scans must not pass for the news.
    queryKey: ['track', store.id, search.number, search.count],
    queryFn: async () => ofThisStore(await track(token, search.number)),
    // The server has already asked every courier by the time it fails.
    retry: false,
    gcTime: 0,
  });
  if (data) return <Parcel parcel={data} store={store} />;
  if (isFetching || !error) return <LoadingState label="Asking the courier" />;
  return <TrackFailure error={error} onRetry={() => void refetch()} />;
}

function TrackForm({ store }: { store: Store }) {
  const [typed, setTyped] = useState('');
  const [asked, setAsked] = useState<Search>();
  const [problem, setProblem] = useState<string>();

  const find = () => {
    const number = typed.trim();
    const isUsable = isTrackingNumber(number);
    setProblem(isUsable ? undefined : 'Type the number as it is on the label');
    setAsked((before) => (isUsable ? { number, count: (before?.count ?? 0) + 1 } : undefined));
  };
  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <TextField
        label="Tracking number"
        value={typed}
        onChangeText={setTyped}
        error={problem}
        autoCapitalize="characters"
        autoCorrect={false}
        returnKeyType="search"
        onSubmitEditing={find}
        testID="tracking-number"
      />
      <Button label="Track" onPress={find} />
      {asked ? <Found search={asked} store={store} /> : null}
    </ScrollView>
  );
}

/** Any parcel of a connected courier, by its number. */
export function TrackScreen() {
  const router = useRouter();
  const parent = useMayOpen('figures') ? '/shipping' : '/';
  const back = () => (router.canGoBack() ? router.back() : router.replace(parent));
  return (
    <Screen title="Track a parcel" onBack={back}>
      <StoreGate area="orders">{(store) => <TrackForm store={store} />}</StoreGate>
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { padding: spacing.lg, gap: spacing.md } });
