import { useRouter } from 'expo-router';
import { type ComponentRef, useRef } from 'react';
import { StyleSheet, type TextInput, View } from 'react-native';

import { spacing } from '@/shared/theme';
import { Button, ErrorText, TextField } from '@/shared/ui';

import { PasswordField } from './PasswordField';
import { useSession } from './SessionProvider';
import { useLogin } from './useLogin';

export function LoginForm() {
  const password = useRef<ComponentRef<typeof TextInput>>(null);
  const router = useRouter();
  const { state } = useSession();
  const form = useLogin();
  const message = form.error ?? (state.status === 'signedOut' ? state.notice : undefined);

  return (
    <View style={styles.form}>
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
      <PasswordField
        ref={password}
        value={form.password}
        onChangeText={form.setPassword}
        autoComplete="current-password"
        onSubmitEditing={form.submit}
      />
      <ErrorText message={message} />
      <Button label="Log in" onPress={form.submit} loading={form.busy} testID="log-in" />
      <Button
        label="I have an invite link"
        variant="quiet"
        disabled={form.busy}
        onPress={() => router.push('/join')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
});
