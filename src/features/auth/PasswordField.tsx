import { type ComponentProps, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { iconSize, touchTarget, useColors } from '@/shared/theme';
import { Icon, TextField } from '@/shared/ui';

function ShowPasswordButton({ shown, onPress }: { shown: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={shown ? 'Hide password' : 'Show password'}
      onPress={onPress}
      style={styles.show}
    >
      <Icon
        name={shown ? 'eye-off-outline' : 'eye-outline'}
        size={iconSize.md}
        color={colors.textMuted}
      />
    </Pressable>
  );
}

/** Hides what is typed until asked. */
export function PasswordField(props: Omit<ComponentProps<typeof TextField>, 'label' | 'after'>) {
  const [isShown, setShown] = useState(false);
  return (
    <TextField
      {...props}
      label="Password"
      testID="password"
      autoCapitalize="none"
      autoCorrect={false}
      secureTextEntry={!isShown}
      after={<ShowPasswordButton shown={isShown} onPress={() => setShown(!isShown)} />}
    />
  );
}

const styles = StyleSheet.create({
  show: {
    minWidth: touchTarget,
    minHeight: touchTarget,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
});
