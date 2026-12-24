import { StyleSheet, View } from 'react-native';

import { money, shortDay } from '@/shared/format';
import { spacing, useColors } from '@/shared/theme';
import { Text } from '@/shared/ui';

import type { SalesDay } from './schemas';

const HEIGHT = 96;

/** A bar for each day's revenue. Days without sales keep a stub, so that the row has no holes. */
export function SalesChart({ days, currency }: { days: SalesDay[]; currency: string }) {
  const colors = useColors();
  const best = days.reduce<SalesDay | undefined>(
    (top, day) => (day.revenue > (top?.revenue ?? 0) ? day : top),
    undefined,
  );
  const first = days[0];
  const last = days[days.length - 1];
  if (!best || !first || !last) return null;
  const summary = `Best day: ${shortDay(best.label)}, ${money(best.revenue, currency)}`;

  return (
    <View accessible accessibilityLabel={`Revenue by day. ${summary}`} style={styles.chart}>
      <Text size="label" color="textMuted">
        {summary}
      </Text>
      <View style={[styles.bars, { borderBottomColor: colors.border }]}>
        {days.map(({ label, revenue }) => (
          <View
            key={label}
            testID={`sales-day-${label}`}
            style={[
              styles.bar,
              {
                height: Math.max(2, (HEIGHT * Math.max(0, revenue)) / best.revenue),
                backgroundColor: revenue > 0 ? colors.brand : colors.border,
              },
            ]}
          />
        ))}
      </View>
      <View style={styles.ends}>
        <Text size="caption" color="textMuted">
          {shortDay(first.label)}
        </Text>
        <Text size="caption" color="textMuted">
          {shortDay(last.label)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { gap: spacing.sm },
  bars: {
    height: HEIGHT,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    borderBottomWidth: 1,
  },
  bar: { flex: 1, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
});
