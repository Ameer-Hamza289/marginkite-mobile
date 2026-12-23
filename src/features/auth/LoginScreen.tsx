import { type ComponentRef, useRef } from 'react';
import { ScrollView, StyleSheet, Text, type TextInput } from 'react-native';

import { fontSize, spacing, useColors } from '@/shared/theme';
import { Button, ErrorText, Screen, TextField } from '@/shared/ui';

import { useSession } from './SessionProvider';
import { useLogin } from './useLogin';

export function LoginScreen() {
  const colors = useColors();
  const password = useRef<ComponentRef<typeof TextInput>>(null);
  const { state } = useSession();
  const form = useLogin();
  const message = form.error ?? (state.status === 'signedOut' ? state.notice : undefined);

  return (
    <Screen title="MarginKite">
      <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
        <Text style={[styles.intro, { color: colors.textMuted }]}>
          Use the same account as on the MarginKite website.
        </Text>
        <TextField
          label="Email"
          testID="email"
          value={form.email}
          onChangeText={form.setEmail}
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          spellCheck={false}
          keyboardType="email-address"
          returnKeyType="next"
          onSubmitEditing={() => password.current?.focus()}
        />
        <TextField
          ref={password}
          label="Password"
          testID="password"
          value={form.password}
          onChangeText={form.setPassword}
          autoCapitalize="none"
          autoComplete="current-password"
          secureTextEntry
          onSubmitEditing={form.submit}
        />
        <ErrorText message={message} />
        <Button label="Log in" onPress={form.submit} loading={form.busy} testID="log-in" />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { padding: spacing.lg, gap: spacing.md },
  intro: { fontSize: fontSize.body },
});
