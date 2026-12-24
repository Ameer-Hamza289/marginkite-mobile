import { type ComponentProps, type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import {
  controlHeight,
  fontFamily,
  fontSize,
  iconSize,
  radius,
  spacing,
  touchTarget,
  useColors,
} from '@/shared/theme';

import { ErrorText } from './ErrorText';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

type Props = Omit<
  ComponentProps<typeof TextInput>,
  'style' | 'accessibilityLabel' | 'accessibilityHint' | 'onFocus' | 'onBlur'
> & {
  label: string;
  error?: string;
  /** The placeholder says enough. Screen readers still hear the label. */
  hidesLabel?: boolean;
  icon?: IconName;
  /** Something to press inside the field. */
  after?: ReactNode;
  /** Shows a way to empty the field once something is typed, in place of `after`. */
  onClear?: () => void;
};

/** The box around the input shows which field is being typed in, and which has a problem. */
function useBorder(error: string | undefined) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  const focus = { onFocus: () => setFocused(true), onBlur: () => setFocused(false) };
  if (error) return { ...focus, color: colors.danger };
  return { ...focus, color: focused ? colors.brand : colors.inputBorder };
}

function ClearButton({ label, onPress }: { label: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Clear ${label.toLowerCase()}`}
      hitSlop={spacing.sm}
      onPress={onPress}
      style={styles.clear}
    >
      <Icon name="close-circle" size={iconSize.sm} color={colors.textMuted} />
    </Pressable>
  );
}

export function TextField({ label, error, hidesLabel, icon, after, onClear, ...input }: Props) {
  const colors = useColors();
  const { color: borderColor, ...focus } = useBorder(error);
  const clear = onClear && input.value ? <ClearButton label={label} onPress={onClear} /> : null;
  const end = clear ?? after;

  return (
    <View style={styles.field}>
      {hidesLabel ? null : (
        <Text size="label" strong>
          {label}
        </Text>
      )}
      <View
        style={[
          styles.box,
          { backgroundColor: colors.surface, borderColor },
          input.editable === false && styles.disabled,
        ]}
      >
        <TextInput
          // The box grows with its text. On the iPhone it would still catch swipes meant for the page.
          scrollEnabled={false}
          {...input}
          {...focus}
          accessibilityLabel={label}
          accessibilityHint={error}
          placeholderTextColor={colors.textMuted}
          style={[
            styles.input,
            icon && styles.besideIcon,
            input.multiline && styles.multiline,
            { color: colors.text },
          ]}
        />
        {/* Over the input, so that a press on it reaches the input too. */}
        {icon ? (
          <View style={styles.icon}>
            <Icon name={icon} size={iconSize.sm} color={colors.textMuted} />
          </View>
        ) : null}
        {end ? <View style={styles.after}>{end}</View> : null}
      </View>
      <ErrorText message={error} />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
  },
  disabled: { opacity: 0.5 },
  input: {
    flex: 1,
    minHeight: controlHeight,
    paddingHorizontal: spacing.lg,
    fontFamily,
    fontSize: fontSize.body,
    fontWeight: '500',
  },
  icon: { position: 'absolute', left: spacing.lg, pointerEvents: 'none' },
  besideIcon: { paddingLeft: spacing.lg + iconSize.sm + spacing.sm },
  after: { paddingRight: spacing.lg },
  clear: {
    minWidth: touchTarget,
    minHeight: touchTarget,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  // The iPhone starts these at the top edge instead of centring them.
  multiline: { paddingVertical: spacing.md },
});
