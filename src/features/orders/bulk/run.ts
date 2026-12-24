import { type QueryClient, skipToken, useQuery } from '@tanstack/react-query';

import type { Outcome } from '../detail/actions/outcome';
import type { OrderRow } from '../schemas';
import type { Task } from './tasks';

/** An order as it was when the person chose it. */
export type Chosen = { id: string; name: string; row: OrderRow };
export type Result = Chosen & { outcome: Outcome };

/** A task going through several orders, or what became of it. */
export type Run = {
  task: Task;
  orders: Chosen[];
  /** Of the orders it got to, in the same order. */
  results: Result[];
  state: 'running' | 'stopping' | 'over';
};

const runKey = (storeId: string) => ['several-orders', storeId];

/** Kept outside the screen, so that leaving it neither stops the task nor hides how it went. */
export function runsOf(queryClient: QueryClient, storeId: string) {
  const queryKey = runKey(storeId);
  const current = () => queryClient.getQueryData<Run | null>(queryKey) ?? null;
  return {
    current,
    set: (run: Run | null) => void queryClient.setQueryData(queryKey, run),
    /** Changes nothing once the run is gone, as after logging out or opening another store. */
    change: (next: (run: Run) => Run) => {
      const before = current();
      if (before) queryClient.setQueryData(queryKey, next(before));
    },
  };
}

export function useRun(storeId: string): Run | null {
  // Nothing is fetched: the query only holds what was reported.
  const { data } = useQuery<Run | null>({
    queryKey: runKey(storeId),
    queryFn: skipToken,
    staleTime: Infinity,
    gcTime: Infinity,
  });
  return data ?? null;
}

/** The orders a run never got to. */
export const notStarted = ({ orders, results }: Run) => orders.slice(results.length);

/** Such as "Booking 2 of 5". */
export function progressOf({ task, orders, results }: Run) {
  const position = Math.min(results.length + 1, orders.length);
  return `${task.doing} ${position} of ${orders.length}`;
}

/** Asked to stop. The last order can end just before that, and then there is nothing left to stop. */
export const stopped = (run: Run): Run =>
  run.state === 'running' ? { ...run, state: 'stopping' } : run;
