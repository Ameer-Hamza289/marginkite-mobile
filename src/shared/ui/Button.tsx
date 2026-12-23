import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { type Colors, fontSize, radius, spacing, touchTarget, useColors } from '@/shared/theme';

type Variant = 'primary' | 'secondary' | 'danger';

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  /** The action is running: shows a spinner and ignores further presses. */
  loading?: boolean;
  testID?: string;
  /** Read by screen readers instead of the label. */
  accessibilityLabel?: string;
  selected?: boolean;
};

function appearance(variant: Variant, colors: Colors) {
  if (variant === 'danger') return { fill: colors.danger, text: colors.onDanger };
  if (variant === 'secondary') return { fill: colors.surface, text: colors.text };
  return { fill: colors.brand, text: colors.onBrand };
}

export function Button(props: Props) {
  const { label, onPress, variant = 'primary', disabled, loading, selected, testID } = props;
  const colors = useColors();
  const { fill, text } = appearance(variant, colors);
  const inactive = Boolean(disabled || loading);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: Boolean(loading), selected }}
      disabled={inactive}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: fill, borderColor: variant === 'secondary' ? colors.border : fill },
        pressed && styles.pressed,
        inactive && styles.inactive,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={text} />
      ) : (
        <Text style={[styles.label, { color: text }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: fontSize.body, fontWeight: '600', textAlign: 'center' },
  pressed: { opacity: 0.8 },
  inactive: { opacity: 0.5 },
});
