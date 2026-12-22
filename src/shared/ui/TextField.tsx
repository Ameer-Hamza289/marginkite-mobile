import { StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';

import { fontSize, radius, spacing, touchTarget, useColors } from '@/shared/theme';

type Props = Omit<TextInputProps, 'style' | 'accessibilityLabel' | 'accessibilityHint'> & {
  label: string;
  error?: string;
};

export function TextField({ label, error, ...input }: Props) {
  const colors = useColors();

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
      <TextInput
        {...input}
        accessibilityLabel={label}
        accessibilityHint={error}
        placeholderTextColor={colors.textMuted}
        style={[
          styles.input,
          {
            color: colors.text,
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : colors.border,
          },
        ]}
      />
      {error ? <Text style={[styles.label, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  label: { fontSize: fontSize.label },
  input: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    fontSize: fontSize.body,
  },
});
