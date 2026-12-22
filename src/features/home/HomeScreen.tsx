import { useMe } from '@/features/auth';
import { EmptyState, ErrorState, LoadingState, Screen } from '@/shared/ui';

import { StoreHome } from './StoreHome';

function HomeContent() {
  const me = useMe();

  if (me.isPending) return <LoadingState label="Loading your store" />;
  if (!me.data) return <ErrorState message={me.error.message} onRetry={() => void me.refetch()} />;
  if (!me.data.store) {
    return (
      <EmptyState
        title="No store yet"
        message="Create your store on the web dashboard, then open the app again."
      />
    );
  }
  return <StoreHome store={me.data.store} />;
}

export function HomeScreen() {
  return (
    <Screen title="Home">
      <HomeContent />
    </Screen>
  );
}
