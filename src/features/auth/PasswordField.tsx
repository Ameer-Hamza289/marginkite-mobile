import { type ComponentProps, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { iconSize, spacing, touchTarget, useColors } from '@/shared/theme';
import { Icon, Text, TextField } from '@/shared/ui';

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

type Props = Omit<ComponentProps<typeof TextField>, 'label' | 'after'> & {
  /** What a new password needs, shown until the field has something wrong to say. */
  rule?: string;
};

/** Hides what is typed until asked. */
export function PasswordField({ rule, ...props }: Props) {
  const [isShown, setShown] = useState(false);
  return (
    <View style={styles.field}>
      <TextField
        {...props}
        label="Password"
        testID="password"
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry={!isShown}
        after={<ShowPasswordButton shown={isShown} onPress={() => setShown(!isShown)} />}
      />
      {rule && !props.error ? (
        <Text size="label" color="textMuted">
          {rule}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  show: {
    minWidth: touchTarget,
    minHeight: touchTarget,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
});
