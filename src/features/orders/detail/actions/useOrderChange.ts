import {
  type QueryClient,
  useIsMutating,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';

import { useToken } from '@/features/auth';
import { ApiError, readOnceTheOtherReadsEnd } from '@/shared/api';
import { questions } from '@/shared/ui';

import type { OrderContext } from '../OrderView';
import type { OrderDetail } from '../schemas';
import { orderKey, useReadOrder } from '../useOrder';
import { orderActionsApi } from './api';
import type { Change } from './changes';
import { notDone, type Outcome, outcomeOfFailure } from './outcome';
import { useLastOutcome, useReportOutcome } from './useOutcome';
import { type Facts, whatChanged } from './whatChanged';

const changeKey = (storeId: string, id: string) => ['order-change', storeId, id];

/** What still has to be checked after the last change, unless the question says it itself. */
function stillToCheck(last: Outcome | null, { tellsLastBooking }: Change) {
  if (last?.result !== 'check' || (last.isBooking && tellsLastBooking)) return null;
  return `First check the last change. ${last.text}`;
}

/**
 * Whether the person agrees, asking only when there is something to say. A last change that still has to
 * be checked is repeated here: its notice may be out of sight, and this is where a second parcel starts.
 */
async function isApproved(change: Change, token: string, last: Outcome | null) {
  const { question, alwaysAsk, warning } = change;
  const alsoSay = await warning?.(token);
  const toCheck = stillToCheck(last, change);
  if (!alwaysAsk && !alsoSay && !toCheck) return true;
  const text = [toCheck, question.text, alsoSay].filter(Boolean).join('\n\n');
  return questions.ask({ ...question, text });
}

/** Reads the order again; an outcome means it is not safe to go on. */
async function reasonToStop(
  seen: OrderDetail,
  readAgain: () => Promise<OrderDetail | null>,
  restsOn?: Facts,
): Promise<Outcome | null> {
  try {
    const now = await readAgain();
    if (!now) return notDone('Shopify is no longer connected. Nothing was sent.');
    const changes = whatChanged(seen, now, restsOn);
    if (!changes.length) return null;
    return notDone(
      `This order changed while you were looking: ${changes.join(', ')}. Nothing was sent. Check it and try again.`,
    );
  } catch (error) {
    if (!(error instanceof ApiError) || error.kind === 'unauthorized') throw error;
    return notDone(`Nothing was sent, as the order could not be checked first. ${error.message}`);
  }
}

/** The order is read again before the change counts as finished; lists follow in their own time. */
async function readEverythingAgain(queryClient: QueryClient, storeId: string, id: string) {
  for (const list of ['orders', 'dashboard', 'task-counts']) {
    void queryClient.invalidateQueries({ queryKey: [list, storeId] });
  }
  await queryClient.invalidateQueries({ queryKey: orderKey(storeId, id) });
}

/** Whether a change to this order is under way, on whichever screen it was started. */
export const useIsChanging = (storeId: string, id: string) =>
  useIsMutating({ mutationKey: changeKey(storeId, id) }) > 0;

/**
 * Makes changes to an order, one at a time. A change runs from the first question until the order has
 * been read again, and keeps running if its screen is closed.
 */
export function useOrderChange({ storeId, id, order, ready, refreshing }: OrderContext) {
  const token = useToken();
  const queryClient = useQueryClient();
  const readOrder = useReadOrder(storeId, id);
  const mutationKey = changeKey(storeId, id);
  const running = useIsChanging(storeId, id);
  const report = useReportOutcome(storeId, id);
  const { outcome: lastOutcome } = useLastOutcome(storeId, id);

  const mutation = useMutation({
    mutationKey,
    // Here rather than where it was started: that screen may be gone by the time it ends.
    onSuccess: (outcome, { isBooking }) => {
      if (outcome) report({ ...outcome, isBooking });
    },
    mutationFn: async (change: Change): Promise<Outcome | null> => {
      if (!(await isApproved(change, token, lastOutcome))) return null;
      // A new read: one under way may have started before the order changed, and a pull cannot end it early.
      const readAgain = () =>
        readOnceTheOtherReadsEnd(queryClient, orderKey(storeId, id), readOrder);
      const stop = await reasonToStop(order, readAgain, change.restsOn);
      if (stop) return stop;
      const outcome = await change
        .send(orderActionsApi(token, id))
        .catch((error: unknown) => outcomeOfFailure(error, change.ifUnclear));
      await readEverythingAgain(queryClient, storeId, id);
      const now = queryClient.getQueryData<OrderDetail | null>(orderKey(storeId, id));
      return (outcome.result === 'done' && now && change.lookAgain?.(now)) || outcome;
    },
  });

  /** Resolves with the outcome, or null when nothing was sent because the person said no. */
  const make = async (change: Change): Promise<Outcome | null> => {
    // Asked of the client, not of the last render: a second tap can come before the next one.
    if (queryClient.isMutating({ mutationKey }) > 0) return null;
    // Failures come back as outcomes. Only an ended session throws, and that opens the login.
    return mutation.mutateAsync(change).catch(() => null);
  };

  // While the order is read again the buttons cannot be pressed, and say why by showing they are busy.
  return {
    make,
    busy: mutation.isPending || refreshing,
    /** As it is right now, for code that waited since the last render. */
    isBusy: () => queryClient.isMutating({ mutationKey }) > 0,
    disabled: !ready || running,
  };
}
