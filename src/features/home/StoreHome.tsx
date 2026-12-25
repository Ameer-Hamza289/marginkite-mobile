import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { PickupCard } from '@/features/pickup';
import { fullDayIn } from '@/shared/format';
import { spacing } from '@/shared/theme';
import { LinkCard, OfflineBanner, PullToRefresh, QueryCard, Text } from '@/shared/ui';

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

type CardProps = { home: ReturnType<typeof useHome>; currency: string };

function TodayCard({ home: { today, age, offline }, currency }: CardProps) {
  return (
    <QueryCard
      title="Today"
      tone="ink"
      query={today}
      age={age(today.data?.generatedAt)}
      quiet={offline}
      loadingHeight={todayFiguresHeight}
    >
      {(data) => <TodayFigures dashboard={data} currency={currency} />}
    </QueryCard>
  );
}

function MonthCard({ home: { month, age, offline }, currency }: CardProps) {
  return (
    <QueryCard
      title="Last 30 days"
      query={month}
      age={age(month.data?.generatedAt)}
      quiet={offline}
      loadingHeight={monthFiguresHeight}
    >
      {(data) => <MonthFigures dashboard={data} currency={currency} />}
    </QueryCard>
  );
}

/** `reloadStore` re-reads the store itself: its currency and time zone can change on the web. */
export function StoreHome({ store, reloadStore }: { store: Store; reloadStore: () => unknown }) {
  const router = useRouter();
  const home = useHome(store);
  const { hasFigures, today, tasks, sample, offline, refreshing, reload, age } = home;
  const refresh = () => {
    void reloadStore();
    void reload();
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<PullToRefresh refreshing={refreshing} onRefresh={refresh} />}
    >
      <StoreLine store={store} />
      {offline ? <OfflineBanner /> : null}
      {hasFigures ? <TodayCard home={home} currency={store.currency} /> : null}
      <WaitingCard
        today={today}
        tasks={tasks}
        sample={sample}
        age={age(tasks.data?.generatedAt)}
        quiet={offline}
        isMain={!hasFigures}
      />
      <PickupCard />
      {hasFigures ? null : (
        // The others find it on the page about shipping.
        <LinkCard
          label="Track a parcel"
          icon="locate-outline"
          onPress={() => router.push('/shipping/track')}
        />
      )}
      {hasFigures ? <MonthCard home={home} currency={store.currency} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingTop: 0, gap: spacing.md },
  store: { gap: spacing.xs / 2 },
});
