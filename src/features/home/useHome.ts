import { ApiError } from '@/shared/api';
import { momentIn } from '@/shared/format';

import { ordersStatus } from './figures';
import { type Store, useLast30Days, useTaskCounts, useToday } from './queries';

/** Everything Home reads, and what its cards need to say about how current it is. */
export function useHome(store: Store) {
  const today = useToday(store);
  const month = useLast30Days(store);
  const latest = today.data ?? month.data;
  const orders = latest && ordersStatus(latest);
  const tasks = useTaskCounts(store, orders);
  const all = [today, month, tasks];

  return {
    today,
    month,
    tasks,
    sample: orders === 'demo' || tasks.data?.sample === true,
    offline: all.some((query) => query.error instanceof ApiError && query.error.kind === 'network'),
    refreshing: all.some((query) => query.isRefetching),
    reload: () => Promise.all(all.map((query) => query.reload())),
    age: (generatedAt?: string) =>
      generatedAt ? momentIn(store.timezone, new Date(generatedAt), new Date()) : undefined,
  };
}
