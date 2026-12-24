import {
  type QueryClient,
  useIsMutating,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';

import { useToken } from '@/features/auth';
import { ApiError } from '@/shared/api';

import { notDone, type Outcome, outcomeOfFailure } from '../detail/actions/outcome';
import { announceOutcome, forgetOutcome, reportOutcome } from '../detail/actions/useOutcome';
import { newOrderApi } from './api';
import { outcomeOf } from './created';
import { isAgreed, type Ready } from './question';
import type { Setup } from './schemas';
import type { Store } from './store';
import { aboutUnfinished, unfinishedOrders } from './unfinished';
import { useNotedRequest } from './useNotedRequest';
import { setupKey } from './useSetup';
import { whatMoved } from './whatMoved';

/** Where a refusal is kept, as there is no order to keep it with. */
export const REFUSED = 'new-order-refused';

type Input = { ready: Ready; setup: Setup };
type InWords = (amount: number) => string;

const keyOf = (storeId: string) => ['create-order', storeId];

/** Also when it was started before this page was opened again. */
export const useIsCreating = (storeId: string) =>
  useIsMutating({ mutationKey: keyOf(storeId) }) > 0;

/** Compares the prices with Shopify's of this moment; an outcome means the order is not to be sent. */
async function reasonToStop(
  { ready, setup }: Input,
  readAgain: () => Promise<Setup>,
  inWords: InWords,
): Promise<Outcome | null> {
  try {
    const moved = whatMoved(ready, setup, await readAgain(), inWords);
    if (!moved.length) return null;
    return notDone(`Nothing was sent: ${moved.join(', ')}. Check the order and try again.`);
  } catch (error) {
    if (!(error instanceof ApiError) || error.kind === 'unauthorized') throw error;
    return notDone(`Nothing was sent, as the prices could not be checked first. ${error.message}`);
  }
}

function readListsAgain(queryClient: QueryClient, storeId: string) {
  for (const list of ['orders', 'dashboard', 'task-counts']) {
    void queryClient.invalidateQueries({ queryKey: [list, storeId] });
  }
}

/** Sends the order and reports what became of it. */
function useSend(store: Store, inWords: InWords) {
  const queryClient = useQueryClient();
  const sendNoted = useNotedRequest(store, inWords);

  const report = (id: string, outcome: Outcome) => {
    reportOutcome(queryClient, store.id, id, outcome);
    announceOutcome(outcome);
  };

  /** Resolves with the new order's id, or null when there is none to show. */
  return async (ready: Ready): Promise<string | null> => {
    try {
      const created = await sendNoted(ready);
      if (!created) return null;
      const { numericId } = created.order;
      const outcome = outcomeOf(created, ready, inWords);
      report(numericId, { ...outcome, isBooking: ready.order.book });
      return numericId;
    } catch (error) {
      report(REFUSED, outcomeOfFailure(error));
      return null;
    } finally {
      readListsAgain(queryClient, store.id);
    }
  };
}

/** Creates an order, and books it if asked. It goes on when the screen is left. */
export function useCreateOrder(store: Store, inWords: InWords) {
  const token = useToken();
  const queryClient = useQueryClient();
  const send = useSend(store, inWords);
  const mutationKey = keyOf(store.id);

  const readAgain = () =>
    queryClient.fetchQuery({
      queryKey: setupKey(store.id),
      queryFn: () => newOrderApi.setup(token),
      staleTime: 0,
      gcTime: 0,
      retry: false,
    });

  const { mutateAsync } = useMutation({
    mutationKey,
    mutationFn: async (input: Input): Promise<string | null> => {
      forgetOutcome(queryClient, store.id, REFUSED);
      const unclear = unfinishedOrders(queryClient, store.id)
        .now()
        .map((one) => aboutUnfinished(one, store.timezone));
      if (!(await isAgreed(input.ready, unclear, token, inWords))) return null;
      const stop = await reasonToStop(input, readAgain, inWords);
      if (!stop) return send(input.ready);
      reportOutcome(queryClient, store.id, REFUSED, stop);
      announceOutcome(stop);
      return null;
    },
  });

  // Asked of the client, not of the last render: a second tap can come before the next one.
  const isBusy = () => queryClient.isMutating({ mutationKey }) > 0;
  /** Resolves with the new order's id, or null when there is none to show. */
  const create = async (input: Input): Promise<string | null> => {
    if (isBusy()) return null;
    // Failures are reported. Only an ended session throws, and that opens the login.
    return mutateAsync(input).catch(() => null);
  };
  return { create, isBusy, busy: useIsCreating(store.id) };
}
