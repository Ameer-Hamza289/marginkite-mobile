import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';

import { isKnownTimezone } from '@/shared/format';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui';

import { type Area, mayOpen } from './access';
import type { Me } from './schemas';
import { useMe } from './useMe';

type Store = NonNullable<Me['store']>;

type Props = {
  /** The part of the store the screen is about, for roles that may open only some. */
  area?: Area;
  /** `reloadStore` re-reads the store itself: its currency and time zone can change on the web. */
  children: (store: Store, reloadStore: () => unknown) => ReactNode;
};

/** A link, or a role that changed meanwhile, can lead to a screen that no tab offers. */
function NotForRole({ storeName }: { storeName: string }) {
  const router = useRouter();
  return (
    <EmptyState
      title="Not open to your role"
      message={`Ask the owner of ${storeName} if you need this.`}
      icon="lock-closed-outline"
      action={{ label: 'Go to Home', onPress: () => router.dismissTo('/') }}
    />
  );
}

/** Screens about a store render once there is one the phone can show truthfully. */
export function StoreGate({ area, children }: Props) {
  const me = useMe();
  const router = useRouter();

  if (me.isPending) return <LoadingState label="Loading your store" />;
  if (!me.data)
    return (
      <ErrorState
        title="Could not load your store"
        message={me.error.message}
        onRetry={() => void me.refetch()}
      />
    );
  const { store } = me.data;
  if (!store) {
    return (
      <EmptyState
        title="No store yet"
        message="Join one with an invite link, or create your store on the web dashboard."
        action={{ label: 'I have an invite link', onPress: () => router.push('/join') }}
      />
    );
  }
  if (area && !mayOpen(store.role, area)) return <NotForRole storeName={store.name} />;
  if (!isKnownTimezone(store.timezone)) {
    return (
      <EmptyState
        title="Cannot show this store"
        icon="globe-outline"
        message={`This phone does not know the time zone ${store.timezone}. Update the phone, or change the time zone on the web.`}
      />
    );
  }
  return children(store, me.refetch);
}
