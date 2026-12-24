import { RefreshControl, ScrollView, StyleSheet } from 'react-native';

import { PickupCard } from '@/features/pickup';
import { spacing, useColors } from '@/shared/theme';
import { OfflineBanner, QueryCard, Text } from '@/shared/ui';

import { MonthFigures, TodayFigures } from './FiguresCards';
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
      <Text color="textMuted" strong>
        {store.name}
      </Text>
      {offline ? <OfflineBanner /> : null}
      <QueryCard
        title="Today"
        tone="ink"
        query={today}
        age={age(today.data?.generatedAt)}
        quiet={offline}
        loadingHeight={136}
      >
        {(data) => <TodayFigures dashboard={data} currency={store.currency} />}
      </QueryCard>
      <WaitingCard
        today={today}
        tasks={tasks}
        sample={sample}
        age={age(tasks.data?.generatedAt)}
        quiet={offline}
      />
      <PickupCard />
      <QueryCard
        title="Last 30 days"
        query={month}
        age={age(month.data?.generatedAt)}
        quiet={offline}
        loadingHeight={208}
      >
        {(data) => <MonthFigures dashboard={data} currency={store.currency} />}
      </QueryCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingTop: 0, gap: spacing.md },
});
