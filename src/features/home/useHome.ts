import { mayOpen } from '@/features/auth';
import { ApiError } from '@/shared/api';
import { momentIn } from '@/shared/format';

import { ordersStatus } from './figures';
import { type Store, useLast30Days, useTaskCounts, useToday } from './queries';

/** Everything Home reads, and what its cards need to say about how current it is. */
export function useHome(store: Store) {
  const mayAsk = mayOpen(store.role, 'figures');
  const today = useToday(store, mayAsk);
  const month = useLast30Days(store, mayAsk);
  // A role this app does not know yet may be one that the server keeps the figures from.
  const isRefused = today.error instanceof ApiError && today.error.kind === 'forbidden';
  const hasFigures = mayAsk && !isRefused;
  const latest = today.data ?? month.data;
  const orders = hasFigures ? latest && ordersStatus(latest) : 'live';
  const tasks = useTaskCounts(store, orders);
  const all = hasFigures ? [today, month, tasks] : [tasks];

  return {
    hasFigures,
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
