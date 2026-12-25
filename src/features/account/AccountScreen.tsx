import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { useSession } from '@/features/auth';
import { canBeTold } from '@/features/notifications';
import { spacing } from '@/shared/theme';
import { Button, LinkCard, Screen, Text } from '@/shared/ui';

import { AccountDetails } from './AccountDetails';

export function AccountScreen() {
  const { signOut } = useSession();
  const router = useRouter();

  return (
    <Screen title="Account">
      <ScrollView contentContainerStyle={styles.content}>
        <AccountDetails />
        <LinkCard
          label="Join another store"
          icon="link-outline"
          onPress={() => router.push('/join')}
        />
        {canBeTold() ? (
          <LinkCard
            label="Notifications"
            icon="notifications-outline"
            onPress={() => router.push('/notifications')}
          />
        ) : null}
        <Button label="Log out" variant="secondary" icon="log-out-outline" onPress={signOut} />
        <Text size="label" color="textMuted" style={styles.version}>
          Version {Constants.expoConfig?.version}
        </Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, padding: spacing.lg, gap: spacing.md },
  version: { textAlign: 'center' },
});
