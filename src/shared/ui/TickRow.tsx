import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { iconSize, radius, spacing, useColors } from '@/shared/theme';

import { Icon } from './Icon';
import { Text } from './Text';
import { usePressFeedback } from './usePressFeedback';

type Props = {
  title: string;
  details?: string;
  /** Something to look at before ticking it. */
  warning?: string;
  /** Such as an amount, at the end of the row. */
  value: string;
  ticked: boolean;
  onToggle: () => void;
};

/** From this size on, the value beside the words would leave them too little room. */
const LARGE_TEXT = 1.3;

/** One of a list to tick. */
export function TickRow({ title, details, warning, value, ticked, onToggle }: Props) {
  const colors = useColors();
  const isBelow = useWindowDimensions().fontScale >= LARGE_TEXT;
  const shownValue = (
    <Text strong style={styles.value}>
      {value}
    </Text>
  );
  const { android_ripple, pressedStyle } = usePressFeedback(0.6);

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={[title, details, warning, value].filter(Boolean).join(', ')}
      accessibilityState={{ checked: ticked }}
      onPress={onToggle}
      android_ripple={android_ripple}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: colors.surface, borderColor: colors.border },
        pressedStyle(pressed),
      ]}
    >
      <Icon
        name={ticked ? 'checkbox' : 'square-outline'}
        size={iconSize.md}
        color={ticked ? colors.brand : colors.inputBorder}
      />
      <View style={styles.words} testID="tick-row-words">
        <Text strong>{title}</Text>
        {details ? (
          <Text size="label" color="textMuted">
            {details}
          </Text>
        ) : null}
        {warning ? (
          <Text size="label" color="danger">
            {warning}
          </Text>
        ) : null}
        {isBelow ? shownValue : null}
      </View>
      {isBelow ? null : shownValue}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  words: { flex: 1 },
  value: { fontVariant: ['tabular-nums'] },
});
