import {
  type QueryClient,
  useIsMutating,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';

import { useToken } from '@/features/auth';
import { ApiError } from '@/shared/api';

import { notDone, type Outcome, outcomeOfFailure } from '../detail/actions/outcome';
import {
  announceOutcome,
  forgetOutcome,
  lastOutcomeOf,
  reportOutcome,
} from '../detail/actions/useOutcome';
import { newOrderApi } from './api';
import { outcomeOf } from './created';
import { isAgreed, type Ready } from './question';
import type { Setup } from './schemas';
import { setupKey } from './useSetup';
import { whatMoved } from './whatMoved';

/**
 * Where an outcome is kept while there is no order to keep it with. A try that may have made one is kept
 * apart from a refusal, as the refusal of a later try says nothing about it.
 */
export const UNCLEAR = 'new-order-unclear';
export const REFUSED = 'new-order-refused';

const lookForIt =
  'The order may exist all the same, with a parcel booked. Look for it under Orders before you try again.';

type Input = { ready: Ready; setup: Setup };
type InWords = (amount: number) => string;

/** Compares the prices with Shopify's of this moment; an outcome means the order is not to be sent. */
async function reasonToStop(
  { ready, setup }: Input,
  readAgain: () => Promise<Setup>,
  inWords: InWords,
): Promise<Outcome | null> {
  try {
    const moved = whatMoved(ready, setup, await readAgain(), inWords);
    if (!moved.length) return null;
    return notDone(
      `Something changed in Shopify: ${moved.join(', ')}. Nothing was sent. Check the order and try again.`,
    );
  } catch (error) {
    if (!(error instanceof ApiError) || error.kind === 'unauthorized') throw error;
    return notDone(`Nothing was sent, as the prices could not be checked first. ${error.message}`);
  }
}

function useReport(storeId: string) {
  const queryClient = useQueryClient();
  return (id: string, outcome: Outcome) => {
    reportOutcome(queryClient, storeId, id, outcome);
    announceOutcome(outcome);
  };
}

function readListsAgain(queryClient: QueryClient, storeId: string) {
  for (const list of ['orders', 'dashboard', 'task-counts']) {
    void queryClient.invalidateQueries({ queryKey: [list, storeId] });
  }
}

/** Creates an order, and books it if asked. It goes on when the screen is left. */
export function useCreateOrder(storeId: string, inWords: InWords) {
  const token = useToken();
  const queryClient = useQueryClient();
  const report = useReport(storeId);
  const mutationKey = ['create-order', storeId];
  const busy = useIsMutating({ mutationKey }) > 0;

  const send = async (ready: Ready): Promise<string | null> => {
    try {
      const created = await newOrderApi.create(token, ready.order);
      const id = created.order.numericId;
      forgetOutcome(queryClient, storeId, UNCLEAR);
      report(id, { ...outcomeOf(created, ready, inWords), isBooking: ready.order.book });
      return id;
    } catch (error) {
      const outcome = outcomeOfFailure(error, lookForIt);
      report(outcome.result === 'check' ? UNCLEAR : REFUSED, outcome);
      return null;
    } finally {
      readListsAgain(queryClient, storeId);
    }
  };

  const { mutateAsync } = useMutation({
    mutationKey,
    mutationFn: async (input: Input): Promise<string | null> => {
      forgetOutcome(queryClient, storeId, REFUSED);
      const unclear = lastOutcomeOf(queryClient, storeId, UNCLEAR);
      if (!(await isAgreed(input.ready, unclear, token, inWords))) return null;
      const readAgain = () =>
        queryClient.fetchQuery({
          queryKey: setupKey(storeId),
          queryFn: () => newOrderApi.setup(token),
          staleTime: 0,
          retry: false,
        });
      const stop = await reasonToStop(input, readAgain, inWords);
      if (!stop) return send(input.ready);
      report(REFUSED, stop);
      return null;
    },
  });

  /** Resolves with the new order's id, or null when there is none to show. */
  const create = async (input: Input): Promise<string | null> => {
    // Asked of the client, not of the last render: a second tap can come before the next one.
    if (queryClient.isMutating({ mutationKey })) return null;
    // Failures are reported. Only an ended session throws, and that opens the login.
    return mutateAsync(input).catch(() => null);
  };
  // Also when it was started before this page was opened again.
  return { create, busy };
}
