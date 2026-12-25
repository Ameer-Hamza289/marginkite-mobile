import { StyleSheet, View } from 'react-native';

import { spacing } from '@/shared/theme';

import { Text } from './Text';

/** `large` is for the few figures a screen is about. `spoken` is the value for a screen reader, such as "3.6 times". */
type Props = { label: string; value: string; large?: boolean; spoken?: string };

export function FigureRow({ label, value, large, spoken }: Props) {
  return (
    <View accessible accessibilityLabel={`${label}: ${spoken ?? value}`} style={styles.row}>
      <Text color="textMuted">{label}</Text>
      <Text size={large ? 'heading' : 'body'} strong>
        {value}
      </Text>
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
});
