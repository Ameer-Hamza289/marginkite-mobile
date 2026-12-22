import { EmptyState, Screen } from '@/shared/ui';

export function OrdersScreen() {
  return (
    <Screen title="Orders">
      <EmptyState title="No orders yet" message="Your orders will appear here." />
    </Screen>
  );
}
