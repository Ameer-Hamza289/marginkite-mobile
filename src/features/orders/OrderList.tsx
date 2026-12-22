import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { spacing, useColors } from '@/shared/theme';
import { TextField } from '@/shared/ui';

import { NoOrders } from './NoOrders';
import { OrderCard } from './OrderCard';
import { inStage, isStage, matches, type Stage } from './rules';
import type { OrderRow } from './schemas';
import { StageTabs } from './StageTabs';

type Props = {
  rows: OrderRow[];
  currency: string;
  timezone: string;
  refreshing: boolean;
  onRefresh: () => void;
};

export function OrderList({ rows, currency, timezone, refreshing, onRefresh }: Props) {
  const colors = useColors();
  const router = useRouter();
  const params = useLocalSearchParams<{ stage?: string }>();
  // The stage lives in the route, so a task tapped on Home opens its tab.
  const stage: Stage = isStage(params.stage) ? params.stage : 'to_confirm';
  const select = (next: Stage) => router.setParams({ stage: next });
  const [term, setTerm] = useState('');
  const shown = rows.filter((row) => inStage(row, stage) && matches(row, term));

  return (
    <View style={styles.fill}>
      <View style={styles.search}>
        <TextField
          label="Search orders"
          placeholder="Number, name or phone"
          value={term}
          onChangeText={setTerm}
          autoCorrect={false}
          returnKeyType="search"
        />
      </View>
      <StageTabs rows={rows} selected={stage} onSelect={select} />
      <FlatList
        data={shown}
        keyExtractor={(order) => order.gid}
        renderItem={({ item }) => (
          <OrderCard order={item} currency={currency} timezone={timezone} />
        )}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <NoOrders term={term} onSearchAll={stage === 'all' ? undefined : () => select('all')} />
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
  search: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  list: { padding: spacing.lg, gap: spacing.md },
});
