import { StyleSheet, View } from 'react-native';

import { spacing, useColors } from '@/shared/theme';

import { Text } from './Text';

export type Bar = {
  id: string;
  value: number;
  /** What to compare it with, drawn behind it. */
  before?: number;
};

type Props = {
  bars: Bar[];
  /** What the bars are, for screen readers: they hear this and the summary instead of each bar. */
  label: string;
  summary: string;
  /** Written below the first and the last bar. */
  first: string;
  last: string;
};

const HEIGHT = 96;

function OneBar({ bar, highest }: { bar: Bar; highest: number }) {
  const colors = useColors();
  const { id, value, before } = bar;
  // One without a value keeps a stub, so that the row has no holes.
  const heightOf = (amount: number) => Math.max(2, (HEIGHT * Math.max(0, amount)) / highest);
  return (
    <View style={styles.slot}>
      {before === undefined ? null : (
        <View
          testID={`before-${id}`}
          // Strong enough to see on the card, and still apart from the stub of an empty bar.
          style={[styles.behind, { height: heightOf(before), backgroundColor: colors.inputBorder }]}
        />
      )}
      <View
        testID={`bar-${id}`}
        style={[
          styles.bar,
          before === undefined ? null : styles.narrow,
          { height: heightOf(value), backgroundColor: value > 0 ? colors.brand : colors.border },
        ]}
      />
    </View>
  );
}

/** Bars in a row, for amounts that follow each other in time. Nothing when all of them are zero. */
export function BarChart({ bars, label, summary, first, last }: Props) {
  const colors = useColors();
  const highest = Math.max(0, ...bars.flatMap(({ value, before = 0 }) => [value, before]));
  if (!highest) return null;

  return (
    <View accessible accessibilityLabel={`${label}. ${summary}`} style={styles.chart}>
      <Text size="label" color="textMuted">
        {summary}
      </Text>
      <View style={[styles.bars, { borderBottomColor: colors.border }]}>
        {bars.map((bar) => (
          <OneBar key={bar.id} bar={bar} highest={highest} />
        ))}
      </View>
      <View style={styles.ends}>
        <Text size="caption" color="textMuted">
          {first}
        </Text>
        <Text size="caption" color="textMuted">
          {last}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { gap: spacing.sm },
  bars: { height: HEIGHT, flexDirection: 'row', gap: 3, borderBottomWidth: 1 },
  slot: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  bar: { width: '100%', borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  narrow: { width: '55%' },
  behind: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  // Wraps, so that long labels in a large font do not run together.
  ends: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.md,
    justifyContent: 'space-between',
  },
});
