import { StyleSheet, View } from 'react-native';

import { spacing } from '@/shared/theme';

import { Text } from './Text';

/** `large` is for the one figure a screen is about. */
type Props = { label: string; value: string; large?: boolean };

/** A figure under its name. */
export function Stat({ label, value, large }: Props) {
  // Words in place of a number ("Not connected") are not worth the size of one.
  const isNumber = /\d/.test(value);
  const size = large && isNumber ? 'display' : isNumber ? 'heading' : 'body';

  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={styles.stat}>
      <Text size="label" color="textMuted">
        {label}
      </Text>
      <Text size={size} strong>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stat: { flexGrow: 1, flexBasis: 120, gap: spacing.xs / 2 },
});
