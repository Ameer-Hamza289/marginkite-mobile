import { Pressable, StyleSheet, View } from 'react-native';

import { iconSize, radius, spacing, touchTarget, useColors } from '@/shared/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { usePressFeedback } from './usePressFeedback';

type StepProps = { label: string; icon: IconName; onPress: () => void };

function Step({ label, icon, onPress }: StepProps) {
  const colors = useColors();
  const { android_ripple, pressedStyle } = usePressFeedback();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      android_ripple={android_ripple}
      style={({ pressed }) => [
        styles.step,
        { borderColor: colors.inputBorder },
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
};

/** A figure to move up and down with a thumb, without a keyboard. */
export function Stepper({ label, value, note, onLess, onMore }: Props) {
  return (
    <View style={styles.row}>
      <View
        accessible
        accessibilityLabel={[`${label}: ${value}`, note].filter(Boolean).join(', ')}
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
      <Step label={`${label}: less`} icon="remove" onPress={onLess} />
      <Step label={`${label}: more`} icon="add" onPress={onMore} />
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
});
