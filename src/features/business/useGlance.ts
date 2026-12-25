import { useQuery } from '@tanstack/react-query';

import type { Me } from '@/features/auth';

import { type StoreRead, storeReadKey, useStoreLoad } from './useStoreRead';

type Store = NonNullable<Me['store']>;

/** A few words about a page, for the way to it: the page's own read, and what it says that needs a look. */
export type Glance<T> = {
  read: StoreRead<T>;
  /** Undefined when there is nothing to say. */
  status: (data: T, store: Store) => string | undefined;
};

/** Long enough that passing by the way to a page does not ask the server each time. */
const GLANCE_KEPT_MS = 5 * 60_000;

/**
 * What a page would say first, read under the page's own name so that the page then opens with it. Nothing
 * while it is read, when that failed, or when Shopify is not connected. Not read at all unless `enabled`, for
 * a page the person may not open.
 */
export function useGlance<T>(
  store: Store,
  { read, status }: Glance<T>,
  enabled = true,
): string | undefined {
  const load = useStoreLoad(store.id, read);
  const { data, error } = useQuery({
    queryKey: storeReadKey(store.id, read.name),
    queryFn: () => load(false),
    enabled,
    staleTime: GLANCE_KEPT_MS,
    // A glance is no reason to ask again whenever the app comes back.
    refetchOnWindowFocus: false,
  });
  if (error || !data) return undefined;
  return status(data, store);
}
