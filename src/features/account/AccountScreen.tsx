import { EmptyState, Screen } from '@/shared/ui';

export function AccountScreen() {
  return (
    <Screen title="Account">
      <EmptyState title="Not signed in" message="Signing in arrives in the next update." />
    </Screen>
  );
}
