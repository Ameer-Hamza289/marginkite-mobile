import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError, useOneAtATime } from '@/shared/api';
import { spacing } from '@/shared/theme';
import { Button, Card, DetailRow, ErrorText, Screen, Text, TextField } from '@/shared/ui';

import { roleNames } from '../access';
import { authApi } from '../api';
import type { Invitation } from '../schemas';
import { useMe } from '../useMe';
import { useOpenAnotherStore } from '../useSwitchStore';
import { useToken } from '../useToken';
import { AccountForm } from './AccountForm';
import { inviteIn } from './fields';

type Found = Invitation & { invite: string };

/** Asks for the link, and reads what it is for. That does not use it up. */
function LinkForm({ onFound }: { onFound: (found: Found) => void }) {
  const [link, setLink] = useState('');
  const [isWrong, setWrong] = useState(false);
  const reading = useOneAtATime(async (invite: string): Promise<Found> => ({
    ...(await authApi.readInvite(invite)),
    invite,
  }));
  const read = () => {
    const invite = inviteIn(link);
    setWrong(!invite);
    if (invite) reading.run(invite, onFound);
  };
  return (
    <Card title="Invite link" icon="link-outline">
      <Text color="textMuted">The owner of the store sends it to you. It works once.</Text>
      <TextField
        label="Paste the link"
        testID="invite-link"
        value={link}
        error={isWrong ? 'This is not an invite link. Copy it again from the message.' : undefined}
        editable={!reading.isPending}
        autoCapitalize="none"
        autoCorrect={false}
        onChangeText={(typed) => {
          setLink(typed);
          setWrong(false);
          reading.forgetError();
        }}
        onSubmitEditing={read}
      />
      <ErrorText message={reading.error?.message} />
      <Button label="Continue" loading={reading.isPending} onPress={read} />
    </Card>
  );
}

const didNothing = (error: Error) =>
  error instanceof ApiError && ['refused', 'forbidden', 'rate-limited'].includes(error.kind);

/** For someone who is logged in already. */
function JoinAsMe({ invite, onJoined }: { invite: string; onJoined: () => void }) {
  const me = useMe();
  const { mutate, isPending, error } = useOpenAnotherStore(authApi.acceptInvite);
  const problem =
    error && !didNothing(error)
      ? `${error.message} You may have joined all the same. Look at your stores under Account.`
      : error?.message;
  return (
    <>
      {me.data ? <Text color="textMuted">{`You join as ${me.data.user.email}.`}</Text> : null}
      <ErrorText message={problem} />
      <Button
        label="Join"
        loading={isPending}
        onPress={() => {
          if (!isPending) mutate(invite, { onSuccess: onJoined });
        }}
      />
    </>
  );
}

/** Takes the link that the owner of a store sent, for people with and without an account. */
export function JoinScreen() {
  const router = useRouter();
  const token = useToken();
  const { bottom } = useSafeAreaInsets();
  // Remembered from when the link was read: the form that logs someone in must stay until it has finished.
  const [found, setFound] = useState<Found & { wasLoggedIn: boolean }>();
  const goHome = () => router.replace('/');
  const back = () => (router.canGoBack() ? router.back() : goHome());

  return (
    <Screen title="Join a store" onBack={back}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: spacing.lg + bottom }]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {found ? (
          <>
            <Card title="You are invited" icon="storefront-outline">
              <DetailRow title={found.store} value={roleNames[found.role]} />
            </Card>
            {found.wasLoggedIn && token ? (
              <JoinAsMe invite={found.invite} onJoined={goHome} />
            ) : (
              <AccountForm invite={found.invite} onJoined={goHome} />
            )}
          </>
        ) : (
          <LinkForm onFound={(read) => setFound({ ...read, wasLoggedIn: token !== '' })} />
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { padding: spacing.lg, gap: spacing.md } });
