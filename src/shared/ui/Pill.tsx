import { StyleSheet, View } from 'react-native';

import { radius, spacing, useColors } from '@/shared/theme';

import { Text } from './Text';

export type PillTone = 'neutral' | 'brand' | 'warning' | 'danger';

const looks = {
  neutral: { fill: 'border', color: 'textMuted' },
  brand: { fill: 'brandSoft', color: 'brand' },
  warning: { fill: 'warning', color: 'onWarning' },
  danger: { fill: 'dangerSoft', color: 'danger' },
} as const;

/** A short word set apart, such as where an order stands. */
export function Pill({ text, tone = 'neutral' }: { text: string; tone?: PillTone }) {
  const colors = useColors();
  const { fill, color } = looks[tone];

  return (
    <View style={[styles.pill, { backgroundColor: colors[fill] }]}>
      <Text size="caption" color={color} strong>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radius.round,
  },
});
