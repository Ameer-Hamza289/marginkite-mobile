import { useMe } from '@/features/auth';
import { isKnownTimezone } from '@/shared/format';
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
  const { store } = me.data;
  if (!isKnownTimezone(store.timezone)) {
    return (
      <EmptyState
        title="Cannot show today"
        message={`This phone does not know the time zone ${store.timezone}. Update the phone, or change the time zone on the web.`}
      />
    );
  }
  return <StoreHome store={store} reloadStore={me.refetch} />;
}

export function HomeScreen() {
  return (
    <Screen title="Home">
      <HomeContent />
    </Screen>
  );
}
