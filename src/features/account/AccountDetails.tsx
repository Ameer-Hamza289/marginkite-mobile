import { StyleSheet, View } from 'react-native';

import { useMe, useSwitchStore } from '@/features/auth';
import { spacing } from '@/shared/theme';
import { Avatar, Card, ErrorState, ErrorText, LoadingState, Text } from '@/shared/ui';

import { StoreList } from './StoreList';

export function AccountDetails() {
  const me = useMe();
  // Held here so that its error outlives the reload a switch can cause.
  const switchStore = useSwitchStore();

  if (me.isPending) return <LoadingState label="Loading your account" />;
  if (!me.data)
    return (
      <ErrorState
        title="Could not load your account"
        message={me.error.message}
        onRetry={() => void me.refetch()}
      />
    );

  return (
    <>
      <Card>
        <View style={styles.person}>
          <Avatar name={me.data.user.name} />
          <View style={styles.words}>
            <Text strong>{me.data.user.name}</Text>
            <Text size="label" color="textMuted">
              {me.data.user.email}
            </Text>
          </View>
        </View>
      </Card>
      <ErrorText message={switchStore.error?.message} />
      <StoreList me={me.data} switchStore={switchStore} />
    </>
  );
}

const styles = StyleSheet.create({
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  words: { flex: 1 },
});
