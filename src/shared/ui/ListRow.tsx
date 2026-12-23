import type { ReactNode } from 'react';
import { type AccessibilityState, Pressable, StyleSheet, Text, View } from 'react-native';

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
      style={({ pressed }) => [styles.row, after ? styles.wraps : null, pressed && styles.pressed]}
    >
      {before}
      <Text style={[styles.label, after ? styles.ownWidth : null, { color: colors.text }]}>
        {label}
      </Text>
      {after ? <View style={styles.after}>{after}</View> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: touchTarget },
  label: { flex: 1, fontSize: fontSize.body },
  // At a large font size what comes after moves below the words, instead of squeezing them.
  wraps: { flexWrap: 'wrap', alignContent: 'center', rowGap: spacing.xs },
  ownWidth: { flexBasis: 'auto' },
  after: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pressed: { opacity: 0.6 },
});
