import Constants from 'expo-constants';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { useSession } from '@/features/auth';
import { fontSize, spacing, useColors } from '@/shared/theme';
import { Button, Screen } from '@/shared/ui';

import { AccountDetails } from './AccountDetails';

export function AccountScreen() {
  const colors = useColors();
  const { signOut } = useSession();

  return (
    <Screen title="Account">
      <ScrollView contentContainerStyle={styles.content}>
        <AccountDetails />
        <Button label="Log out" variant="secondary" icon="log-out-outline" onPress={signOut} />
        <Text style={[styles.version, { color: colors.textMuted }]}>
          Version {Constants.expoConfig?.version}
        </Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, padding: spacing.lg, gap: spacing.md },
  version: { fontSize: fontSize.label, textAlign: 'center' },
});
