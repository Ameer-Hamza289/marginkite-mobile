import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { StoreGate, useToken } from '@/features/auth';
import { useReloadable } from '@/shared/api';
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
  const newestFirst = (parcel.history ?? []).toReversed();
  const now = new Date();
  return (
    <>
      <Card title={status || 'Status unknown'} icon="cube-outline">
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

function Found({ number, store }: { number: string; store: Store }) {
  const token = useToken();
  const { data, error, reload } = useReloadable(['track', store.id, number], () =>
    track(token, number),
  );
  if (data) return <Parcel parcel={data} store={store} />;
  if (!error) return <LoadingState label="Asking the courier" />;
  return (
    <>
      <ErrorText message={error.message} />
      <Button label="Try again" variant="secondary" onPress={() => void reload()} />
    </>
  );
}

function TrackForm({ store }: { store: Store }) {
  const [typed, setTyped] = useState('');
  const [asked, setAsked] = useState('');
  const [problem, setProblem] = useState<string>();

  const find = () => {
    const number = typed.trim();
    const isUsable = isTrackingNumber(number);
    setProblem(isUsable ? undefined : 'Type the number as it is on the label');
    setAsked(isUsable ? number : '');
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
      {asked ? <Found key={asked} number={asked} store={store} /> : null}
    </ScrollView>
  );
}

/** Any parcel of a connected courier, by its number. */
export function TrackScreen() {
  const router = useRouter();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/shipping'));
  return (
    <Screen title="Track a parcel" onBack={back}>
      <StoreGate>{(store) => <TrackForm store={store} />}</StoreGate>
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { padding: spacing.lg, gap: spacing.md } });
