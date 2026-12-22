import { RefreshControl, ScrollView, StyleSheet } from 'react-native';

import type { Me } from '@/features/auth';
import { ApiError } from '@/shared/api';
import { timeIn } from '@/shared/format';
import { spacing, useColors } from '@/shared/theme';
import { OfflineBanner, QueryCard } from '@/shared/ui';

import { FigureRow } from './FigureRow';
import { returnRateFigure, todayFigures } from './figures';
import { useLast30Days, useTaskCounts, useToday } from './queries';
import { WaitingCard } from './WaitingCard';

type Store = NonNullable<Me['store']>;

export function StoreHome({ store }: { store: Store }) {
  const colors = useColors();
  const today = useToday(store.timezone);
  const month = useLast30Days();
  const tasks = useTaskCounts();
  const all = [today, month, tasks];

  const offline = all.some(
    (query) => query.error instanceof ApiError && query.error.kind === 'network',
  );
  const loadedAt = today.dataUpdatedAt
    ? timeIn(store.timezone, new Date(today.dataUpdatedAt))
    : undefined;
  const refresh = () => all.forEach((query) => void query.refetch());

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={all.some((query) => query.isRefetching)}
          onRefresh={refresh}
          tintColor={colors.brand}
        />
      }
    >
      {offline ? <OfflineBanner lastUpdated={loadedAt} /> : null}
      <QueryCard title="Today" query={today}>
        {(data) =>
          todayFigures(data, store.currency).map((figure) => (
            <FigureRow key={figure.label} {...figure} />
          ))
        }
      </QueryCard>
      <QueryCard title="Last 30 days" query={month}>
        {(data) => <FigureRow {...returnRateFigure(data)} />}
      </QueryCard>
      <WaitingCard today={today} tasks={tasks} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
});
