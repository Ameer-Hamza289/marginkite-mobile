import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query';

import { useToken } from '@/features/auth';
import { questions } from '@/shared/ui';

import { orderActionsApi } from '../detail/actions/api';
import { type Outcome, outcomeOfFailure } from '../detail/actions/outcome';
import { reportOutcome } from '../detail/actions/useOutcome';
import { warningsOf } from '../rules';
import type { OrderRow } from '../schemas';
import { type Chosen, runsOf } from './run';
import { countOf, type Task } from './tasks';

type Start = { task: Task; orders: Chosen[] };
type Done = { outcome: Outcome; isUnclear: boolean };

/** The server wants the number at the end of Shopify's id. */
const chosenOf = ({ gid, name }: OrderRow): Chosen => ({ id: gid.split('/').pop() ?? '', name });

/** Everything the task does to the orders, and which of them have something to look at first. */
async function isAgreed(task: Task, rows: OrderRow[], token: string) {
  const warned = rows.filter((row) => warningsOf(row).length > 0);
  const text = [
    rows.map(({ name }) => name).join(', '),
    task.about,
    warned.length
      ? `Look at these first: ${warned.map((row) => `${row.name} (${warningsOf(row).join(', ')})`).join('; ')}.`
      : null,
    await task.warning(token),
  ];
  return questions.ask({
    title: `${task.verb} ${countOf(rows.length)}?`,
    text: text.filter(Boolean).join('\n\n'),
    yes: `${task.verb} ${rows.length}`,
  });
}

async function doOne(task: Task, token: string, { id, name }: Chosen): Promise<Done> {
  try {
    return { outcome: await task.send(orderActionsApi(token, id), name), isUnclear: false };
  } catch (error) {
    const outcome = outcomeOfFailure(error, task.ifUnclear);
    return { outcome, isUnclear: outcome.result === 'check' };
  }
}

/**
 * Goes through the orders one at a time, so that it is known for each how it went even when the connection
 * drops halfway. After an unclear answer it stops: the next ones would most likely end the same way.
 */
async function goThrough(
  { task, orders }: Start,
  token: string,
  queryClient: QueryClient,
  storeId: string,
) {
  const runs = runsOf(queryClient, storeId);
  for (const order of orders) {
    if (runs.current()?.state !== 'running') return;
    const { outcome, isUnclear } = await doOne(task, token, order);
    // The order's own page keeps saying so, until someone has looked.
    if (outcome.result === 'check') {
      reportOutcome(queryClient, storeId, order.id, { ...outcome, isBooking: task.isBooking });
    }
    runs.change({ results: [...(runs.current()?.results ?? []), { ...order, outcome }] });
    if (isUnclear) return;
  }
}

/** Does one thing to several orders, also when the screen is left meanwhile. */
export function useSeveralOrders(storeId: string) {
  const token = useToken();
  const queryClient = useQueryClient();
  const runs = runsOf(queryClient, storeId);
  const mutationKey = ['several-orders', storeId];

  const { mutate } = useMutation({
    mutationKey,
    mutationFn: async ({ task, rows }: { task: Task; rows: OrderRow[] }) => {
      if (!(await isAgreed(task, rows, token))) return;
      const orders = rows.map(chosenOf);
      runs.set({ task, orders, results: [], state: 'running' });
      await goThrough({ task, orders }, token, queryClient, storeId);
    },
    onSettled: () => {
      runs.change({ state: 'over' });
      for (const read of ['orders', 'order', 'dashboard', 'task-counts']) {
        void queryClient.invalidateQueries({ queryKey: [read, storeId] });
      }
    },
  });

  return {
    // Asked of the client, not of the last render: a second tap can come before the next one.
    start: (task: Task, rows: OrderRow[]) => {
      if (!queryClient.isMutating({ mutationKey })) mutate({ task, rows });
    },
    stop: () => runs.change({ state: 'stopping' }),
    forget: () => runs.set(null),
  };
}
