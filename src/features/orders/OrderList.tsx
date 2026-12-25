import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  type ComponentProps,
  type ReactNode,
  useCallback,
  useDeferredValue,
  useState,
} from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { spacing, useColors } from '@/shared/theme';
import { TextField } from '@/shared/ui';

import { ChooseSeveral } from './bulk/ChooseSeveral';
import { FollowUpAll } from './followups/FollowUpAll';
import { NoOrders } from './NoOrders';
import { OrderCard } from './OrderCard';
import { inStage, isStage, matches, type Stage } from './rules';
import type { OrderRow } from './schemas';
import { StageTabs } from './StageTabs';

type Props = {
  storeId: string;
  /** Shown above the orders. */
  notices: ReactNode;
  rows: OrderRow[];
  currency: string;
  timezone: string;
  refreshing: boolean;
  onRefresh: () => void;
};

/** What is typed in the search box. A task tapped on Home starts afresh, so it shows its orders. */
function useSearchTerm(task: string | undefined) {
  const [search, setSearch] = useState({ term: '', task });
  const term = search.task === task ? search.term : '';
  const setTerm = (next: string) => setSearch({ term: next, task });
  return [term, setTerm] as const;
}

function useOrderRow(currency: string, timezone: string) {
  const router = useRouter();
  const open = useCallback(
    // The server wants the number at the end of Shopify's id.
    (gid: string) =>
      router.push({ pathname: '/order/[id]', params: { id: gid.split('/').pop()! } }),
    [router],
  );
  return useCallback(
    ({ item }: { item: OrderRow }) => (
      <OrderCard order={item} currency={currency} timezone={timezone} onOpen={open} />
    ),
    [currency, timezone, open],
  );
}

type HeaderProps = Pick<Props, 'notices' | 'rows'> & ComponentProps<typeof ChooseSeveral>;

/** What can be done to more than one of the orders below. */
function Header({ notices, rows, ...several }: HeaderProps) {
  // It is about all stuck parcels, so it is not offered beside only some of them.
  const hasFollowUpAll = several.stage === 'followup' && !several.search.trim();
  return (
    <View style={styles.header}>
      {notices}
      {hasFollowUpAll ? <FollowUpAll rows={rows} /> : null}
      <ChooseSeveral {...several} />
    </View>
  );
}

function SearchBox({ term, onChange }: { term: string; onChange: (term: string) => void }) {
  return (
    <View style={styles.search}>
      <TextField
        label="Search orders"
        hidesLabel
        icon="search"
        placeholder="Search number, name or phone"
        value={term}
        onChangeText={onChange}
        onClear={() => onChange('')}
        clearLabel="Clear search"
        autoCorrect={false}
        returnKeyType="search"
      />
    </View>
  );
}

export function OrderList(props: Props) {
  const { storeId, notices, rows, currency, timezone, refreshing, onRefresh } = props;
  const colors = useColors();
  const router = useRouter();
  const params = useLocalSearchParams<{ stage?: string; task?: string }>();
  // The stage lives in the route, so a task tapped on Home opens its tab.
  const stage: Stage = isStage(params.stage) ? params.stage : 'to_confirm';
  const select = (next: Stage) => router.setParams({ stage: next });
  const [term, setTerm] = useSearchTerm(params.task);
  const searched = useDeferredValue(term);
  const shown = rows.filter((row) => inStage(row, stage) && matches(row, searched));
  const renderOrder = useOrderRow(currency, timezone);

  return (
    <View style={styles.fill}>
      <SearchBox term={term} onChange={setTerm} />
      <StageTabs rows={rows} selected={stage} onSelect={select} />
      <FlatList
        // A new tab starts at its newest order, not where the last one was scrolled to.
        key={stage}
        keyboardDismissMode="on-drag"
        data={shown}
        keyExtractor={(order) => order.gid}
        renderItem={renderOrder}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <Header
            notices={notices}
            rows={rows}
            storeId={storeId}
            stage={stage}
            search={searched}
            count={shown.length}
          />
        }
        ListEmptyComponent={
          <NoOrders
            term={term}
            stage={stage}
            anyOrders={rows.length > 0}
            onShowAll={stage === 'all' ? undefined : () => select('all')}
          />
        }
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  search: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  header: { gap: spacing.md },
  list: { padding: spacing.lg, gap: spacing.md },
});
