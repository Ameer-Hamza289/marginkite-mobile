import { StyleSheet, Text, View } from 'react-native';

import { fontSize, spacing, useColors } from '@/shared/theme';

/** `large` is for the few figures a screen is about. */
type Props = { label: string; value: string; large?: boolean };

export function FigureRow({ label, value, large }: Props) {
  const colors = useColors();

  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={styles.row}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <Text style={[styles.value, large && styles.large, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // Wraps, so a long amount at a large font size moves to its own line instead of being cut off.
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  label: { fontSize: fontSize.body },
  value: { fontSize: fontSize.body, fontWeight: '600', fontVariant: ['tabular-nums'] },
  large: { fontSize: fontSize.heading, fontWeight: '700' },
});
