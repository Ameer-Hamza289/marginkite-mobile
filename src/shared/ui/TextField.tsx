import type { ComponentProps } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { fontSize, radius, spacing, touchTarget, useColors } from '@/shared/theme';

import { ErrorText } from './ErrorText';

type Props = Omit<
  ComponentProps<typeof TextInput>,
  'style' | 'accessibilityLabel' | 'accessibilityHint'
> & {
  label: string;
  error?: string;
  /** The placeholder says enough. Screen readers still hear the label. */
  hidesLabel?: boolean;
};

export function TextField({ label, error, hidesLabel, ...input }: Props) {
  const colors = useColors();

  return (
    <View style={styles.field}>
      {hidesLabel ? null : <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>}
      <TextInput
        {...input}
        accessibilityLabel={label}
        accessibilityHint={error}
        placeholderTextColor={colors.textMuted}
        style={[
          styles.input,
          input.multiline && styles.multiline,
          {
            color: colors.text,
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : colors.inputBorder,
          },
          input.editable === false && styles.disabled,
        ]}
      />
      <ErrorText message={error} />
    </View>
  );
}

const styles = StyleSheet.create({
  disabled: { opacity: 0.5 },
  field: { gap: spacing.xs },
  label: { fontSize: fontSize.label },
  input: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    fontSize: fontSize.body,
  },
  // The iPhone starts these at the top edge instead of centring them.
  multiline: { paddingVertical: spacing.md },
});
