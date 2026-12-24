import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

import { useToken } from '@/features/auth';

import { lastOutcomeOf, reportOutcome } from '../detail/actions/useOutcome';
import { useReadOrders } from '../detail/useOrder';
import type { OrderRow } from '../schemas';
import { isAgreed } from './agree';
import { doOne } from './doOne';
import { type Chosen, type Run, runsOf, stopped } from './run';
import type { Task } from './tasks';

/** The server wants the number at the end of Shopify's id. */
const chosenOf = (row: OrderRow): Chosen => ({
  id: row.gid.split('/').pop() ?? '',
  name: row.name,
  row,
});

const AWAKE = 'several-orders';

/** Keeps the phone on meanwhile, as it may break off the work when it goes to sleep. */
async function whileAwake(work: () => Promise<void>) {
  // Not being able to is no reason to stop.
  const ignore = () => {};
  await activateKeepAwakeAsync(AWAKE).catch(ignore);
  try {
    await work();
  } finally {
    await deactivateKeepAwake(AWAKE).catch(ignore);
  }
}

function readEverythingAgain(queryClient: QueryClient, storeId: string) {
  for (const read of ['orders', 'order', 'dashboard', 'task-counts']) {
    void queryClient.invalidateQueries({ queryKey: [read, storeId] });
  }
}

/**
 * Does one thing to several orders, one at a time, so that it is known for each how it went even when the
 * connection drops halfway. It goes on when the screen is left.
 */
export function useSeveralOrders(storeId: string) {
  const token = useToken();
  const queryClient = useQueryClient();
  const readOrder = useReadOrders(storeId);
  const runs = runsOf(queryClient, storeId);
  const mutationKey = ['several-orders', storeId];

  const goThrough = async ({ task, orders }: Pick<Run, 'task' | 'orders'>) => {
    for (const order of orders) {
      if (runs.current()?.state !== 'running') return;
      const { outcome, goOn } = await doOne(task, token, readOrder, order);
      // The order's own page says so too. A refusal is left out, so as not to replace what must be checked.
      if (outcome.result !== 'not-done') {
        reportOutcome(queryClient, storeId, order.id, { ...outcome, isBooking: task.isBooking });
      }
      runs.change((run) => ({ ...run, results: [...run.results, { ...order, outcome }] }));
      if (!goOn) return;
    }
  };

  const { mutate, isPending } = useMutation({
    mutationKey,
    mutationFn: async ({ task, rows }: { task: Task; rows: OrderRow[] }) => {
      const orders = rows.map(chosenOf);
      const lastOutcome = (id: string) => lastOutcomeOf(queryClient, storeId, id);
      if (!(await isAgreed(task, orders, token, lastOutcome))) return;
      runs.set({ task, orders, results: [], state: 'running' });
      await whileAwake(() => goThrough({ task, orders }));
    },
    onSettled: () => {
      runs.change((run) => ({ ...run, state: 'over' }));
      readEverythingAgain(queryClient, storeId);
    },
  });

  return {
    // Asked of the client, not of the last render: a second tap can come before the next one.
    start: (task: Task, rows: OrderRow[]) => {
      if (!queryClient.isMutating({ mutationKey })) mutate({ task, rows });
    },
    /** It is being started: the question is prepared or open. */
    starting: isPending,
    stop: () => runs.change(stopped),
    forget: () => runs.set(null),
  };
}
