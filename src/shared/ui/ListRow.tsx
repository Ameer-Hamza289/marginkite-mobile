import type { ReactNode } from 'react';
import { type AccessibilityState, Pressable, StyleSheet, Text } from 'react-native';

import { fontSize, spacing, touchTarget, useColors } from '@/shared/theme';

type Props = {
  label: string;
  onPress: () => void;
  /** Read by screen readers instead of the label. */
  accessibilityLabel?: string;
  accessibilityState?: AccessibilityState;
  before?: ReactNode;
  after?: ReactNode;
};

/** A line of a card that can be pressed as a whole. */
export function ListRow({ label, onPress, before, after, ...accessibility }: Props) {
  const colors = useColors();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibility.accessibilityLabel ?? label}
      accessibilityState={accessibility.accessibilityState}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {before}
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      {after}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: touchTarget },
  label: { flex: 1, fontSize: fontSize.body },
  pressed: { opacity: 0.6 },
});
