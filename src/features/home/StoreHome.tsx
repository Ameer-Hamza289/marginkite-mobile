import { RefreshControl, ScrollView, StyleSheet } from 'react-native';

import { spacing, useColors } from '@/shared/theme';
import { FigureRow, OfflineBanner, QueryCard } from '@/shared/ui';

import { returnRateFigure, todayFigures } from './figures';
import type { Store } from './queries';
import { useHome } from './useHome';
import { WaitingCard } from './WaitingCard';

/** `reloadStore` re-reads the store itself: its currency and time zone can change on the web. */
export function StoreHome({ store, reloadStore }: { store: Store; reloadStore: () => unknown }) {
  const colors = useColors();
  const { today, month, tasks, sample, offline, refreshing, reload, age } = useHome(store);
  const refresh = () => {
    void reloadStore();
    void reload();
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.brand} />
      }
    >
      {offline ? <OfflineBanner /> : null}
      {/* What needs doing comes before what is only good to know. */}
      <WaitingCard
        today={today}
        tasks={tasks}
        sample={sample}
        age={age(tasks.data?.generatedAt)}
        quiet={offline}
      />
      <QueryCard title="Today" query={today} age={age(today.data?.generatedAt)} quiet={offline}>
        {(data) =>
          todayFigures(data, store.currency).map((figure) => (
            <FigureRow key={figure.label} {...figure} large />
          ))
        }
      </QueryCard>
      <QueryCard
        title="Last 30 days"
        query={month}
        age={age(month.data?.generatedAt)}
        quiet={offline}
      >
        {(data) => <FigureRow {...returnRateFigure(data)} large />}
      </QueryCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
});
