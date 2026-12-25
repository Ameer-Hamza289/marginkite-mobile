import {
  type ComponentProps,
  type ComponentRef,
  type ReactNode,
  type Ref,
  type RefObject,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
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

import { useDoneKey } from './DoneKey';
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
  /** Shows a way to empty the field once something is typed, in place of `after`. */
  onClear?: () => void;
  /** What screen readers hear for that way. */
  clearLabel?: string;
};

type Input = ComponentRef<typeof TextInput>;

/** The box around the input shows which field is being typed in, and which has a problem. */
function useBorder(error: string | undefined) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  const focus = { onFocus: () => setFocused(true), onBlur: () => setFocused(false) };
  if (error) return { ...focus, color: colors.danger };
  return { ...focus, color: focused ? colors.brand : colors.inputBorder };
}

/** The field keeps its own hold on the input and shares it with whoever passed a ref. */
function useInputRef(passed: Ref<Input> | undefined) {
  const own = useRef<Input>(null);
  useImperativeHandle(passed, () => own.current as Input, []);
  return own;
}

/** A way to empty the field while it has text. Focus then moves back to the field rather than nowhere. */
function useClear(
  props: Pick<Props, 'onClear' | 'clearLabel' | 'value'>,
  own: RefObject<Input | null>,
) {
  const { onClear, clearLabel, value } = props;
  if (!onClear || !value) return null;
  const clearAndFocus = () => {
    onClear();
    own.current?.focus();
  };
  return <ClearButton label={clearLabel ?? 'Clear text'} onPress={clearAndFocus} />;
}

function ClearButton({ label, onPress }: { label: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.clear}
    >
      <Icon name="close-circle" size={iconSize.sm} color={colors.textMuted} />
    </Pressable>
  );
}

function FieldLabel({ label }: { label: string }) {
  return (
    <Text size="label" strong>
      {label}
    </Text>
  );
}

export function TextField(props: Props) {
  const { label, error, spokenLabel, hidesLabel, icon, after, onClear, clearLabel, ref, ...input } =
    props;
  const colors = useColors();
  const { color: borderColor, ...focus } = useBorder(error);
  const own = useInputRef(ref);
  const clear = useClear({ onClear, clearLabel, value: input.value }, own);
  const end = clear ?? after;
  const { inputAccessoryViewID, doneKey } = useDoneKey(input.keyboardType);

  return (
    <View style={styles.field}>
      {hidesLabel ? null : <FieldLabel label={label} />}
      <View
        style={[
          styles.box,
          { backgroundColor: colors.surface, borderColor },
          input.editable === false && styles.disabled,
        ]}
      >
        <TextInput
          ref={own}
          // The box grows with its text. On the iPhone it would still catch swipes meant for the page.
          scrollEnabled={false}
          inputAccessoryViewID={inputAccessoryViewID}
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
        {end ? <View style={styles.after}>{end}</View> : null}
      </View>
      <ErrorText message={error} />
      {doneKey}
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
