import { EmptyState, Screen } from '@/shared/ui';

export function HomeScreen() {
  return (
    <Screen title="Home">
      <EmptyState
        title="Nothing to show yet"
        message="Today's numbers and waiting tasks will appear here."
      />
    </Screen>
  );
}
