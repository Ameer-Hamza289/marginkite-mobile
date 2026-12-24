import { type DimensionValue, StyleSheet, View } from 'react-native';

import { radius, spacing, useColors } from '@/shared/theme';

/** How much of the row each line takes, so that the lines look like words and not a grid. */
const lineWidths: DimensionValue[] = ['70%', '45%', '85%', '55%'];

type BlockProps = { width: DimensionValue; height: number; round?: boolean };

function Block({ width, height, round }: BlockProps) {
  const colors = useColors();
  return (
    <View
      style={[
        { width, height, backgroundColor: colors.border },
        round ? styles.round : styles.line,
      ]}
    />
  );
}

/**
 * Grey lines where text will be. They keep still: a list is opened many times a day, and the review-ui skill
 * keeps motion for feedback. Screen readers hear the label of what holds them.
 */
export function PlaceholderLines({ lines, figure }: { lines: number; figure?: boolean }) {
  return (
    <View style={styles.lines}>
      {figure ? <Block width="40%" height={32} /> : null}
      {lineWidths.slice(0, lines).map((width, index) => (
        <Block key={index} width={width} height={14} />
      ))}
    </View>
  );
}

/** The outline of one card of a list: a picture, two lines beside it and one below. */
export function PlaceholderCard() {
  const colors = useColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.top}>
        <Block width={44} height={44} round />
        <View style={styles.words}>
          <Block width="60%" height={16} />
          <Block width="35%" height={12} />
        </View>
        <Block width={64} height={16} />
      </View>
      <Block width="80%" height={12} />
      <Block width={88} height={22} round />
    </View>
  );
}

const styles = StyleSheet.create({
  lines: { gap: spacing.sm + 2 },
  line: { borderRadius: radius.sm / 2 },
  round: { borderRadius: radius.round },
  card: { padding: spacing.lg, gap: spacing.md, borderRadius: radius.lg, borderWidth: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  words: { flex: 1, gap: spacing.sm },
});
