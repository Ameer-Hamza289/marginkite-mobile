import { useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useRef } from 'react';

import { useToken } from '@/features/auth';
import { ApiError } from '@/shared/api';

import { check, outcomeOfFailure } from '../detail/actions/outcome';
import { announceOutcome } from '../detail/actions/useOutcome';
import { newOrderApi } from './api';
import type { NewOrder } from './newOrder';
import type { Ready } from './question';
import type { Created } from './schemas';
import type { Store } from './store';
import { aboutUnfinished, unfinishedOrders } from './unfinished';

/**
 * The id to send an order with. The server answers an id it has seen with what became of the first
 * request, so the same order gets the same id again while nobody knows whether the first arrived.
 */
function useRequestId(isUnfinished: (id: string) => boolean) {
  const last = useRef<{ id: string; order: string } | null>(null);
  return {
    next: (order: NewOrder) => {
      const text = JSON.stringify(order);
      const isSame = last.current?.order === text && isUnfinished(last.current.id);
      if (!last.current || !isSame) last.current = { id: randomUUID(), order: text };
      return last.current.id;
    },
    /** The server did answer, and would only repeat that answer. */
    done: () => {
      last.current = null;
    },
  };
}

const mayExist = (error: ApiError) =>
  error.kind !== 'unauthorized' && outcomeOfFailure(error).result === 'check';

/**
 * Sends an order that is noted on the phone for as long as it may exist without anyone knowing. Resolves
 * with null when that is how it ended, and throws when there is certainly no order.
 */
export function useNotedRequest(store: Store, inWords: (amount: number) => string) {
  const token = useToken();
  const unfinished = unfinishedOrders(useQueryClient(), store.id);
  const requestId = useRequestId((id) => unfinished.now().some((one) => one.id === id));

  return async ({ order, totals }: Ready): Promise<Created | null> => {
    const id = requestId.next(order);
    const earlier = unfinished.now().find((one) => one.id === id);
    const { name } = order.customer;
    const note = { id, customer: name, total: inWords(totals.total), at: Date.now() };
    await unfinished.note(note);
    try {
      const created = await newOrderApi.create(token, order, id);
      await unfinished.forget(id);
      return created;
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      if (error.kind === 'server') requestId.done();
      if (!mayExist(error)) {
        // A refusal, such as of too many attempts, says nothing about an earlier try.
        await (earlier ? unfinished.note(earlier) : unfinished.forget(id));
        throw error;
      }
      const unclear = { ...note, reason: error.message };
      await unfinished.note(unclear);
      announceOutcome(check(aboutUnfinished(unclear, store.timezone)));
      return null;
    }
  };
}
