import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { StoreGate, useMayOpen, useMe, useToken } from '@/features/auth';
import { money, whenText } from '@/shared/format';
import { spacing } from '@/shared/theme';
import {
  Button,
  Card,
  ErrorText,
  FigureRow,
  LoadingState,
  Screen,
  Text,
  TextField,
  Timeline,
} from '@/shared/ui';

import { isTrackingNumber, track, type TrackedParcel } from './api';

type Store = { id: string; currency: string; timezone: string };

function Parcel({ parcel, store }: { parcel: TrackedParcel; store: Store }) {
  const { status, city, amount } = parcel;
  const couriers = useMe().data?.couriers ?? [];
  const courier = couriers.find(({ id }) => id === parcel.courier)?.name;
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

function Found({ search, store }: { search: Search; store: Store }) {
  const token = useToken();
  const { data, error, isFetching, refetch } = useQuery({
    // Each search asks anew, as old scans must not pass for the news.
    queryKey: ['track', store.id, search.number, search.count],
    queryFn: () => track(token, search.number),
    // The server has already asked every courier by the time it fails.
    retry: false,
    gcTime: 0,
  });
  if (data) return <Parcel parcel={data} store={store} />;
  if (isFetching || !error) return <LoadingState label="Asking the courier" />;
  return (
    <>
      <ErrorText message={error.message} />
      <Button label="Try again" variant="secondary" onPress={() => void refetch()} />
    </>
  );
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
