import { StyleSheet, Text } from 'react-native';

import { useMe } from '@/features/auth';
import { fontSize, useColors } from '@/shared/theme';
import { Card, ErrorState, LoadingState } from '@/shared/ui';

import { StoreList } from './StoreList';

export function AccountDetails() {
  const colors = useColors();
  const me = useMe();

  if (me.isPending) return <LoadingState label="Loading your account" />;
  if (!me.data) return <ErrorState message={me.error.message} onRetry={() => void me.refetch()} />;

  return (
    <>
      <Card>
        <Text style={[styles.name, { color: colors.text }]}>{me.data.user.name}</Text>
        <Text style={[styles.email, { color: colors.textMuted }]}>{me.data.user.email}</Text>
      </Card>
      <StoreList me={me.data} />
    </>
  );
}

const styles = StyleSheet.create({
  name: { fontSize: fontSize.heading, fontWeight: '600' },
  email: { fontSize: fontSize.body },
});
