import { StyleSheet, Text, View } from 'react-native';

import { fontSize, radius, spacing, useColors } from '@/shared/theme';

type Props = { text: string; tone?: 'neutral' | 'brand' | 'danger' };

/** A short word or number set apart, such as where an order stands. */
export function Pill({ text, tone = 'neutral' }: Props) {
  const colors = useColors();
  const looks = {
    neutral: { backgroundColor: colors.border, color: colors.textMuted },
    brand: { backgroundColor: colors.brandSoft, color: colors.brand },
    danger: { backgroundColor: colors.dangerSoft, color: colors.danger },
  };
  const { backgroundColor, color } = looks[tone];

  return (
    <View style={[styles.pill, { backgroundColor }]}>
      <Text style={[styles.text, { color }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    minWidth: spacing.xl,
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs / 2,
    borderRadius: radius.round,
  },
  text: { fontSize: fontSize.label, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
