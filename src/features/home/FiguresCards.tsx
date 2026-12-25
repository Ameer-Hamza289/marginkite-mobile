import { StyleSheet, View } from 'react-native';

import { spacing } from '@/shared/theme';
import { Stat } from '@/shared/ui';

import { monthFigures, ordersStatus, todayFigures } from './figures';
import { SalesChart } from './SalesChart';
import type { Dashboard } from './schemas';

type Props = { dashboard: Dashboard; currency: string };

/** About as tall as the figures once loaded, so that the page does not jump. No spacing token is this size. */
export const todayFiguresHeight = 136;
export const monthFiguresHeight = 208;

export function TodayFigures({ dashboard, currency }: Props) {
  const { revenue, others } = todayFigures(dashboard, currency);
  return (
    <>
      <View style={styles.row}>
        <Stat {...revenue} large />
      </View>
      <View style={styles.row}>
        {others.map((figure) => (
          <Stat key={figure.label} {...figure} />
        ))}
      </View>
    </>
  );
}

export function MonthFigures({ dashboard, currency }: Props) {
  // Sample sales and a failed source's zeros must not be drawn as the store's own.
  const isReal = ordersStatus(dashboard) === 'live';
  return (
    <>
      <View style={styles.row}>
        {monthFigures(dashboard, currency).map((figure) => (
          <Stat key={figure.label} {...figure} />
        ))}
      </View>
      {isReal && dashboard.series ? (
        <SalesChart days={dashboard.series} currency={currency} />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
});
