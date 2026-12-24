import { Pressable, StyleSheet } from 'react-native';

import { radius, spacing, touchTarget, useColors } from '@/shared/theme';

import { Text } from './Text';
import { usePressFeedback } from './usePressFeedback';

type Props = { label: string; count?: number; selected: boolean; onPress: () => void };

/** One of a strip to pick from, with how many it holds when that is known. */
export function Chip({ label, count, selected, onPress }: Props) {
  const colors = useColors();
  const fill = selected ? colors.brand : colors.surface;
  const { android_ripple, pressedStyle } = usePressFeedback(
    0.7,
    colors[selected ? 'onBrand' : 'text'],
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count === undefined ? label : `${label}: ${count}`}
      accessibilityState={{ selected }}
      onPress={onPress}
      android_ripple={android_ripple}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: fill, borderColor: selected ? fill : colors.border },
        pressedStyle(pressed),
      ]}
    >
      <Text size="label" color={selected ? 'onBrand' : 'text'} strong>
        {label}
      </Text>
      {count === undefined ? null : (
        <Text size="label" color={selected ? 'onBrand' : 'textMuted'} strong>
          {count}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: touchTarget,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.round,
    borderWidth: 1,
    overflow: 'hidden',
  },
});
