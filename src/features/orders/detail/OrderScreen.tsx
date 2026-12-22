import { useRouter } from 'expo-router';
import { RefreshControl, ScrollView, StyleSheet } from 'react-native';

import { spacing, useColors } from '@/shared/theme';

import { CustomerSection } from './CustomerSection';
import { ItemsSection, ProfitSection } from './MoneySections';
import { type OrderContext, OrderView } from './OrderView';
import { ActivitySection, ParcelSection, RiskSection, WarningsSection } from './StatusSections';

function OrderBody({ order, id, currency, timezone, refreshing, onRefresh }: OrderContext) {
  const colors = useColors();
  const router = useRouter();
  const scans = () => router.push({ pathname: '/order/[id]/tracking', params: { id } });

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} />
      }
    >
      <WarningsSection flags={order.flags} />
      <CustomerSection address={order.order.address} />
      <RiskSection risk={order.risk} />
      <ItemsSection order={order.order} currency={currency} />
      <ProfitSection economics={order.economics} currency={currency} />
      <ParcelSection order={order} onScans={scans} />
      <ActivitySection activity={order.activity} timezone={timezone} />
    </ScrollView>
  );
}

export function OrderScreen() {
  return <OrderView title="Order">{(context) => <OrderBody {...context} />}</OrderView>;
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
});
