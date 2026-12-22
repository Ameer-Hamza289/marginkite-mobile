import { StyleSheet, Text, View } from 'react-native';

import { fontSize, spacing, useColors } from '@/shared/theme';
import { Button, Screen, TextField } from '@/shared/ui';

import { useSession } from './SessionProvider';
import { useLogin } from './useLogin';

export function LoginScreen() {
  const colors = useColors();
  const { state } = useSession();
  const form = useLogin();
  const message = form.error ?? (state.status === 'signedOut' ? state.notice : undefined);

  return (
    <Screen title="MarginKite">
      <View style={styles.form}>
        <TextField
          label="Email"
          value={form.email}
          onChangeText={form.setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
        />
        <TextField
          label="Password"
          value={form.password}
          onChangeText={form.setPassword}
          autoCapitalize="none"
          autoComplete="current-password"
          secureTextEntry
          onSubmitEditing={form.submit}
        />
        {message ? (
          <Text accessibilityRole="alert" style={[styles.message, { color: colors.danger }]}>
            {message}
          </Text>
        ) : null}
        <Button label="Log in" onPress={form.submit} loading={form.busy} testID="log-in" />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { padding: spacing.lg, gap: spacing.md },
  message: { fontSize: fontSize.body },
});
