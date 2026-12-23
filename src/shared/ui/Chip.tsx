import { Pressable, StyleSheet, Text } from 'react-native';

import { fontSize, radius, spacing, touchTarget, useColors } from '@/shared/theme';

type Props = { label: string; selected: boolean; onPress: () => void };

/** One of a strip of filters. */
export function Chip({ label, selected, onPress }: Props) {
  const colors = useColors();
  const fill = selected ? colors.brand : colors.surface;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: fill, borderColor: selected ? fill : colors.border },
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.label, { color: selected ? colors.onBrand : colors.text }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: touchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.round,
    borderWidth: 1,
  },
  label: { fontSize: fontSize.label, fontWeight: '600' },
  pressed: { opacity: 0.7 },
});
