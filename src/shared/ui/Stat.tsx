import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { spacing } from '@/shared/theme';

import { Text } from './Text';

/** `large` is for the one figure a screen is about. */
type Props = { label: string; value: string; large?: boolean };

/** Beyond this a seven-digit amount would break in the middle. It is large as it is. */
export const LARGEST_DISPLAY = 1.4;

/** Words in place of a number ("Not connected") are not worth the size of one. */
function sizeOf(value: string, large?: boolean) {
  if (!/\d/.test(value)) return 'body';
  return large ? 'display' : 'heading';
}

/** Room for the name of a figure, and for each letter of its value, before the text size of the phone. */
const NAME_WIDTH = 96;
const LETTER_WIDTH = 10.5;

/** A figure under its name. */
export function Stat({ label, value, large }: Props) {
  const { fontScale } = useWindowDimensions();
  const width = Math.max(NAME_WIDTH, value.length * LETTER_WIDTH) * fontScale;

  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      // Side by side, or below each other when the figures need the width. A large one stands alone.
      style={[styles.stat, large ? null : { flexBasis: width }]}
    >
      <Text size="label" color="textMuted">
        {label}
      </Text>
      <Text
        size={sizeOf(value, large)}
        strong
        maxFontSizeMultiplier={large ? LARGEST_DISPLAY : undefined}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stat: { flexGrow: 1, flexShrink: 1, gap: spacing.xs / 2 },
});
