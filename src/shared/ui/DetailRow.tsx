import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { iconSize, spacing, touchTarget, useColors } from '@/shared/theme';

import { Icon } from './Icon';
import { Text } from './Text';
import { usePressFeedback } from './usePressFeedback';

/** `danger` is for a value that needs a look, `good` for one that is in order. */
type Tone = 'danger' | 'good';

type Props = {
  title: string;
  details?: string;
  value?: string;
  /** A few words below the value. */
  note?: string;
  tone?: Tone;
  onPress?: () => void;
};

const colorOf = { danger: 'danger', good: 'brand' } as const;

/** From this size on, a value beside the words would leave them too little room. */
const LARGE_TEXT = 1.3;

type Words = Omit<Props, 'onPress'>;

function RowWords({ title, details, value, note, tone }: Words) {
  const isBelow = useWindowDimensions().fontScale >= LARGE_TEXT;
  const color = tone && colorOf[tone];
  return (
    <View style={[styles.content, isBelow ? null : styles.sideBySide]}>
      <View style={isBelow ? null : styles.words}>
        <Text strong>{title}</Text>
        {details ? (
          <Text size="label" color="textMuted">
            {details}
          </Text>
        ) : null}
      </View>
      <View style={isBelow ? null : styles.figure}>
        {value ? (
          <Text strong color={note ? undefined : color} style={styles.value}>
            {value}
          </Text>
        ) : null}
        {note ? (
          <Text size="label" color={color ?? 'textMuted'}>
            {note}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** A line about one thing: what it is, and the figure that matters. It opens something when pressed. */
export function DetailRow({ onPress, ...words }: Props) {
  const { textMuted } = useColors();
  const { android_ripple, pressedStyle } = usePressFeedback(0.6);
  const { title, details, value, note } = words;
  return (
    <Pressable
      accessible
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={[title, details, value, note].filter(Boolean).join(', ')}
      disabled={!onPress}
      onPress={onPress}
      android_ripple={android_ripple}
      style={({ pressed }) => [styles.row, pressedStyle(pressed)]}
    >
      <RowWords {...words} />
      {onPress ? <Icon name="chevron-forward" size={iconSize.sm} color={textMuted} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: touchTarget },
  content: { flex: 1 },
  sideBySide: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  words: { flex: 1 },
  figure: { alignItems: 'flex-end', maxWidth: '50%' },
  value: { fontVariant: ['tabular-nums'] },
});
