import { ActivityIndicator, Keyboard, Pressable, StyleSheet } from 'react-native';

import {
  type Colors,
  controlHeight,
  iconSize,
  radius,
  spacing,
  touchTarget,
  useColors,
} from '@/shared/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { usePressFeedback } from './usePressFeedback';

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
  secondary: { fill: colors.surface, border: colors.border, text: colors.text },
  quiet: { fill: 'transparent', border: 'transparent', text: colors.brand },
  danger: { fill: colors.danger, border: colors.danger, text: colors.onDanger },
  quietDanger: { fill: 'transparent', border: 'transparent', text: colors.danger },
});

/**
 * Android scrolls back to the field being typed in as soon as the page changes, away from what a press
 * brought: the error or the "Saved" beside the button.
 */
const withoutKeyboard = (onPress: () => void) => () => {
  Keyboard.dismiss();
  onPress();
};

export function Button(props: Props) {
  const { label, onPress, variant = 'primary', icon, disabled, loading, testID } = props;
  const { fill, border, text } = appearance(useColors())[variant];
  const isQuiet = variant === 'quiet' || variant === 'quietDanger';
  const inactive = Boolean(disabled || loading);
  const { android_ripple, pressedStyle } = usePressFeedback(0.8, text);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: Boolean(loading) }}
      disabled={inactive}
      onPress={withoutKeyboard(onPress)}
      android_ripple={android_ripple}
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        isQuiet && styles.quiet,
        { backgroundColor: fill, borderColor: border },
        pressed && styles.pressed,
        pressedStyle(pressed),
        inactive && styles.inactive,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={text} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={iconSize.sm} color={text} /> : null}
          <Text strong style={[styles.label, { color: text }]}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: controlHeight,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  // Words without a box need only the room of a finger.
  quiet: { minHeight: touchTarget },
  label: { flexShrink: 1, textAlign: 'center' },
  pressed: { transform: [{ scale: 0.98 }] },
  inactive: { opacity: 0.5 },
});
