import { type ComponentProps, type ReactNode, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import {
  controlHeight,
  fontFamily,
  fontSize,
  iconSize,
  radius,
  spacing,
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
};

/** The box around the input shows which field is being typed in, and which has a problem. */
function useBorder(error: string | undefined) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  const color = error ? colors.danger : focused ? colors.brand : colors.inputBorder;
  return { color, onFocus: () => setFocused(true), onBlur: () => setFocused(false) };
}

export function TextField({ label, error, hidesLabel, icon, after, ...input }: Props) {
  const colors = useColors();
  const { color: borderColor, ...focus } = useBorder(error);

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
        {icon ? <Icon name={icon} size={iconSize.sm} color={colors.textMuted} /> : null}
        <TextInput
          {...input}
          {...focus}
          accessibilityLabel={label}
          accessibilityHint={error}
          placeholderTextColor={colors.textMuted}
          style={[styles.input, input.multiline && styles.multiline, { color: colors.text }]}
        />
        {after}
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
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  disabled: { opacity: 0.5 },
  input: {
    flex: 1,
    minHeight: controlHeight,
    paddingHorizontal: 0,
    fontFamily,
    fontSize: fontSize.body,
    fontWeight: '500',
  },
  // The iPhone starts these at the top edge instead of centring them.
  multiline: { paddingVertical: spacing.md },
});
