import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { PickupCard } from '@/features/pickup';
import { fullDayIn } from '@/shared/format';
import { spacing, useColors } from '@/shared/theme';
import { OfflineBanner, QueryCard, Text } from '@/shared/ui';

import { MonthFigures, monthFiguresHeight, TodayFigures, todayFiguresHeight } from './FiguresCards';
import type { Store } from './queries';
import { useHome } from './useHome';
import { WaitingCard } from './WaitingCard';

/** Which store and which day "Today" below is about, in the store's own time zone. */
function StoreLine({ store }: { store: Store }) {
  return (
    <View accessible style={styles.store}>
      <Text strong>{store.name}</Text>
      <Text size="label" color="textMuted">
        {fullDayIn(store.timezone, new Date())}
      </Text>
    </View>
  );
}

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
      <StoreLine store={store} />
      {offline ? <OfflineBanner /> : null}
      <QueryCard
        title="Today"
        tone="ink"
        query={today}
        age={age(today.data?.generatedAt)}
        quiet={offline}
        loadingHeight={todayFiguresHeight}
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
        loadingHeight={monthFiguresHeight}
      >
        {(data) => <MonthFigures dashboard={data} currency={store.currency} />}
      </QueryCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingTop: 0, gap: spacing.md },
  store: { gap: spacing.xs / 2 },
});
