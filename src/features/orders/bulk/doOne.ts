import { ApiError } from '@/shared/api';

import { orderActionsApi } from '../detail/actions/api';
import { notDone, type Outcome, outcomeOfFailure } from '../detail/actions/outcome';
import type { OrderDetail } from '../detail/schemas';
import type { OrderRow } from '../schemas';
import type { Chosen } from './run';
import type { Task } from './tasks';

export type ReadOrder = (id: string) => Promise<OrderDetail | null>;
type Done = { outcome: Outcome; goOn: boolean };

/** What the person agreed to, as the list and the order's own page both have it. */
const facts: [
  name: string,
  inList: (row: OrderRow) => unknown,
  now: (order: OrderDetail) => unknown,
][] = [
  ['the stage', (row) => row.stage, (now) => now.stage],
  ['the total', (row) => row.total, (now) => now.order.total],
  ['the unpaid amount', (row) => row.outstanding, (now) => now.order.outstanding],
  ['the parcel', (row) => row.tracking ?? null, (now) => now.tracking ?? null],
];

const whatMoved = (row: OrderRow, now: OrderDetail) =>
  facts.filter(([, inList, asNow]) => inList(row) !== asNow(now)).map(([name]) => name);

/** The order as it is now, or why nothing can be sent for it. */
async function lookFirst(read: ReadOrder, { id, row }: Chosen): Promise<OrderDetail | Done> {
  try {
    const now = await read(id);
    if (!now) {
      const text = 'Shopify is no longer connected. Nothing was sent.';
      return { outcome: notDone(text), goOn: false };
    }
    const moved = whatMoved(row, now);
    if (!moved.length) return now;
    const text = `Changed since you chose it: ${moved.join(', ')}. Nothing was sent.`;
    return { outcome: notDone(text), goOn: true };
  } catch (error) {
    if (!(error instanceof ApiError) || error.kind === 'unauthorized') throw error;
    const text = `Nothing was sent, as the order could not be checked first. ${error.message}`;
    return { outcome: notDone(text), goOn: error.kind === 'refused' };
  }
}

/**
 * Does the task to one order, if it is still the order the person chose. It does not go on after an answer
 * that never came or is unclear: the next orders would most likely end the same way.
 */
export async function doOne(
  task: Task,
  token: string,
  read: ReadOrder,
  one: Chosen,
): Promise<Done> {
  const now = await lookFirst(read, one);
  if ('goOn' in now) return now;
  try {
    return { outcome: await task.send(orderActionsApi(token, one.id), now), goOn: true };
  } catch (error) {
    const outcome = outcomeOfFailure(error, task.ifUnclear);
    return { outcome, goOn: outcome.result !== 'check' };
  }
}
