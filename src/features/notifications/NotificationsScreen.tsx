import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { type Me, useMe } from '@/features/auth';
import { openPhoneSettings } from '@/shared/links';
import { spacing } from '@/shared/theme';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  ErrorText,
  LoadingState,
  Screen,
  SwitchRow,
  Text,
} from '@/shared/ui';

import { type Kind, kindsFor } from './kinds';
import { canBeTold } from './phone';
import { useChoice } from './useChoice';

const Blocked = () => (
  <Card title="Switched off on this phone" icon="notifications-off-outline">
    <Text color="textMuted">
      The phone does not let MarginKite show notifications. Allow them in its settings, then come
      back here.
    </Text>
    <Button label="Open phone settings" variant="secondary" onPress={openPhoneSettings} />
  </Card>
);

function Choices({ me }: { me: Me }) {
  const choice = useChoice(me.user.id);
  const [last, setLast] = useState<{ kind: Kind; isOn: boolean }>();
  if (choice.isLoading) return <LoadingState label="Loading notifications" />;
  if (choice.isBlocked) return <Blocked />;
  if (choice.failure) {
    return (
      <ErrorState
        title="Nothing may arrive on this phone"
        message={choice.failure.message}
        onRetry={choice.retry}
      />
    );
  }

  // The switch moves at once, and moves back when it could not be saved.
  const isOn = (kind: Kind) =>
    choice.isSaving && last?.kind === kind ? last.isOn : choice.kinds.includes(kind);
  return (
    <>
      <Card title="Tell me about" icon="notifications-outline">
        {kindsFor(me).map(({ id, label, details }) => (
          <SwitchRow
            key={id}
            testID={`tell-${id}`}
            label={label}
            details={details}
            value={isOn(id)}
            disabled={choice.isSaving}
            onChange={(next) => {
              setLast({ kind: id, isOn: next });
              choice.change(id, next);
            }}
          />
        ))}
      </Card>
      <ErrorText message={choice.error?.message} />
      <Text size="label" color="textMuted">
        {me.stores.length > 1 ? 'For all your stores, on this phone. ' : 'On this phone only. '}
        Logging out stops them.
      </Text>
    </>
  );
}

function Page() {
  const me = useMe();
  if (me.isPending) return <LoadingState label="Loading notifications" />;
  if (!me.data) {
    return (
      <ErrorState
        title="Could not load your account"
        message={me.error.message}
        onRetry={() => void me.refetch()}
      />
    );
  }
  if (!kindsFor(me.data).length) {
    return (
      <EmptyState
        icon="notifications-outline"
        title="Nothing to be told about"
        message="Your role has no notifications yet."
      />
    );
  }
  return <Choices me={me.data} />;
}

/** What this phone is told about while the app is closed. */
export function NotificationsScreen() {
  const router = useRouter();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/account'));
  return (
    <Screen title="Notifications" onBack={back}>
      <ScrollView contentContainerStyle={styles.content}>
        {canBeTold() ? (
          <Page />
        ) : (
          <EmptyState
            icon="notifications-off-outline"
            title="Not in this version"
            message="This version of MarginKite cannot show notifications."
          />
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, padding: spacing.lg, gap: spacing.md },
});
