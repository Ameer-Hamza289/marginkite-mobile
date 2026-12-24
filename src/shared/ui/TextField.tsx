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
  /** What screen readers say instead of the label, when that alone would not be clear. */
  spokenLabel?: string;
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
  const focus = { onFocus: () => setFocused(true), onBlur: () => setFocused(false) };
  if (error) return { ...focus, color: colors.danger };
  return { ...focus, color: focused ? colors.brand : colors.inputBorder };
}

export function TextField({ label, error, spokenLabel, ...rest }: Props) {
  const { hidesLabel, icon, after, ...input } = rest;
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
        <TextInput
          // The box grows with its text. On the iPhone it would still catch swipes meant for the page.
          scrollEnabled={false}
          {...input}
          {...focus}
          accessibilityLabel={spokenLabel ?? label}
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
        {after ? <View style={styles.after}>{after}</View> : null}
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
  // The iPhone starts these at the top edge instead of centring them.
  multiline: { paddingVertical: spacing.md },
});
