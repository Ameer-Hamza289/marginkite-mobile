import Constants from 'expo-constants';
import { ScrollView, StyleSheet } from 'react-native';

import { useSession } from '@/features/auth';
import { spacing } from '@/shared/theme';
import { Button, type Question, questions, Screen, Text } from '@/shared/ui';

import { AccountDetails } from './AccountDetails';

const loggingOut: Question = {
  title: 'Log out of MarginKite?',
  text: 'You will need your email and password to log in again.',
  yes: 'Log out',
};

export function AccountScreen() {
  const { signOut } = useSession();
  const logOut = async () => {
    if (await questions.ask(loggingOut)) signOut();
  };

  return (
    <Screen title="Account">
      <ScrollView contentContainerStyle={styles.content}>
        <AccountDetails />
        <Button
          label="Log out"
          variant="secondary"
          icon="log-out-outline"
          onPress={() => void logOut()}
        />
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
