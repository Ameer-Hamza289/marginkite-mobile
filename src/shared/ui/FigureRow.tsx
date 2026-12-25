import { StyleSheet, View } from 'react-native';

import { spacing } from '@/shared/theme';

import { Text } from './Text';

/** `large` is for the few figures a screen is about. */
type Props = {
  label: string;
  value: string;
  large?: boolean;
  /** The value for a screen reader, such as "3.6 times". */
  spoken?: string;
  /** What to keep in mind about it. */
  note?: string;
};

export function FigureRow({ label, value, large, spoken, note }: Props) {
  return (
    <View
      accessible
      accessibilityLabel={[`${label}: ${spoken ?? value}`, note].filter(Boolean).join(', ')}
      style={styles.all}
    >
      <View style={styles.row}>
        <Text color="textMuted">{label}</Text>
        <Text size={large ? 'heading' : 'body'} strong>
          {value}
        </Text>
      </View>
      {note ? (
        <Text size="label" color="textMuted">
          {note}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: spacing.xs },
  // Wraps, so a long amount at a large font size moves to its own line instead of being cut off.
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
});
