import Constants from 'expo-constants';
import { ScrollView, StyleSheet } from 'react-native';

import { useSession } from '@/features/auth';
import { spacing } from '@/shared/theme';
import { Button, Screen, Text } from '@/shared/ui';

import { AccountDetails } from './AccountDetails';

export function AccountScreen() {
  const { signOut } = useSession();

  return (
    <Screen title="Account">
      <ScrollView contentContainerStyle={styles.content}>
        <AccountDetails />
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
