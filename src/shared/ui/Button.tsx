import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import {
  type Colors,
  fontSize,
  iconSize,
  radius,
  spacing,
  touchTarget,
  useColors,
} from '@/shared/theme';

import { Icon, type IconName } from './Icon';

/** `quiet` is for what is seldom needed: words without a box, so the main action stands out. */
type Variant = 'primary' | 'secondary' | 'quiet' | 'danger' | 'quietDanger';

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: IconName;
  disabled?: boolean;
  /** The action is running: shows a spinner and ignores further presses. */
  loading?: boolean;
  testID?: string;
  /** Read by screen readers instead of the label. */
  accessibilityLabel?: string;
};

const appearance = (colors: Colors) => ({
  primary: { fill: colors.brand, border: colors.brand, text: colors.onBrand },
  secondary: { fill: colors.surface, border: colors.inputBorder, text: colors.text },
  quiet: { fill: 'transparent', border: 'transparent', text: colors.brand },
  danger: { fill: colors.danger, border: colors.danger, text: colors.onDanger },
  quietDanger: { fill: 'transparent', border: 'transparent', text: colors.danger },
});

export function Button(props: Props) {
  const { label, onPress, variant = 'primary', icon, disabled, loading, testID } = props;
  const { fill, border, text } = appearance(useColors())[variant];
  const inactive = Boolean(disabled || loading);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: Boolean(loading) }}
      disabled={inactive}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: fill, borderColor: border },
        pressed && styles.pressed,
        inactive && styles.inactive,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={text} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={iconSize.sm} color={text} /> : null}
          <Text style={[styles.label, { color: text }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: touchTarget,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { flexShrink: 1, fontSize: fontSize.body, fontWeight: '600', textAlign: 'center' },
  pressed: { opacity: 0.7 },
  inactive: { opacity: 0.5 },
});
