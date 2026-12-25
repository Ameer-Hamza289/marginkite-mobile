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

/** Screens about a store render once there is one the phone can show truthfully. */
export function StoreGate({ area, children }: Props) {
  const me = useMe();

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
        message="Create your store on the web dashboard, then open the app again."
      />
    );
  }
  // A link, or a store switched meanwhile, can lead to a screen that no tab offers.
  if (area && !mayOpen(store.role, area)) {
    return (
      <EmptyState
        title="Not open to your role"
        message={`Ask the owner of ${store.name} if you need this.`}
      />
    );
  }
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
