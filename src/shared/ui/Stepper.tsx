import { type AccessibilityActionEvent, Pressable, StyleSheet, View } from 'react-native';

import { iconSize, radius, spacing, touchTarget, useColors } from '@/shared/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { usePressFeedback } from './usePressFeedback';

type StepProps = { label: string; icon: IconName; onPress: () => void; disabled: boolean };

function Step({ label, icon, onPress, disabled }: StepProps) {
  const colors = useColors();
  const { android_ripple, pressedStyle } = usePressFeedback();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={android_ripple}
      style={({ pressed }) => [
        styles.step,
        { borderColor: colors.inputBorder },
        disabled ? styles.inactive : null,
        pressedStyle(pressed),
      ]}
    >
      <Icon name={icon} size={iconSize.sm} color={colors.brand} />
    </Pressable>
  );
}

type Props = {
  label: string;
  value: string;
  /** A few words below the label, such as what it was. */
  note?: string;
  onLess: () => void;
  onMore: () => void;
  /** False at a limit, such as all parcels delivered, where a press would do nothing. */
  canLess: boolean;
  canMore: boolean;
};

const adjustments = [{ name: 'increment' }, { name: 'decrement' }];

/** A figure to move up and down with a thumb, without a keyboard. */
export function Stepper({ label, value, note, onLess, onMore, canLess, canMore }: Props) {
  // VoiceOver reads an adjustable value again after each swipe; Android also hears the live region.
  const adjust = ({ nativeEvent }: AccessibilityActionEvent) => {
    if (nativeEvent.actionName === 'increment' && canMore) onMore();
    if (nativeEvent.actionName === 'decrement' && canLess) onLess();
  };
  return (
    <View style={styles.row}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={[`${label}: ${value}`, note].filter(Boolean).join(', ')}
        accessibilityValue={{ text: value }}
        accessibilityActions={adjustments}
        onAccessibilityAction={adjust}
        accessibilityLiveRegion="polite"
        style={styles.words}
      >
        <Text size="label" color="textMuted">
          {label}
        </Text>
        <Text strong style={styles.value}>
          {value}
        </Text>
        {note ? (
          <Text size="label" color="textMuted">
            {note}
          </Text>
        ) : null}
      </View>
      <Step label={`${label}: less`} icon="remove" onPress={onLess} disabled={!canLess} />
      <Step label={`${label}: more`} icon="add" onPress={onMore} disabled={!canMore} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  words: { flex: 1 },
  value: { fontVariant: ['tabular-nums'] },
  step: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.round,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  // As a disabled Button looks.
  inactive: { opacity: 0.5 },
});
