import { type ComponentRef, useRef, useState } from 'react';
import { Pressable, StyleSheet, type TextInput, View } from 'react-native';

import { iconSize, radius, spacing, touchTarget, useColors } from '@/shared/theme';
import { Button, ErrorText, Icon, TextField, usePressFeedback } from '@/shared/ui';

import { useSession } from './SessionProvider';
import { useLogin } from './useLogin';

function ShowPasswordButton({ shown, onPress }: { shown: boolean; onPress: () => void }) {
  const colors = useColors();
  const { android_ripple, pressedStyle } = usePressFeedback();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={shown ? 'Hide password' : 'Show password'}
      onPress={onPress}
      android_ripple={android_ripple}
      style={({ pressed }) => [styles.show, pressedStyle(pressed)]}
    >
      <Icon
        name={shown ? 'eye-off-outline' : 'eye-outline'}
        size={iconSize.md}
        color={colors.textMuted}
      />
    </Pressable>
  );
}

export function LoginForm() {
  const password = useRef<ComponentRef<typeof TextInput>>(null);
  const [passwordShown, setPasswordShown] = useState(false);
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
      <TextField
        ref={password}
        label="Password"
        testID="password"
        value={form.password}
        onChangeText={form.setPassword}
        autoCapitalize="none"
        autoComplete="current-password"
        autoCorrect={false}
        secureTextEntry={!passwordShown}
        onSubmitEditing={form.submit}
        after={
          <ShowPasswordButton
            shown={passwordShown}
            onPress={() => setPasswordShown(!passwordShown)}
          />
        }
      />
      <ErrorText message={message} />
      <Button label="Log in" onPress={form.submit} loading={form.busy} testID="log-in" />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  // Round and clipped, so that the ripple keeps to the button around the eye.
  show: {
    minWidth: touchTarget,
    minHeight: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.round,
    overflow: 'hidden',
  },
});
