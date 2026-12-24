import { type QueryClient, skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import type { Outcome } from './outcome';

// News of something finished is not repeated when the order is opened again later.
const OLD_NEWS_MS = 60_000;

export const outcomeTitles: Record<Outcome['result'], string> = {
  done: 'Done',
  check: 'Check this order',
  'not-done': 'Not done',
};

type Reported = Outcome & { at: number };

const outcomeKey = (storeId: string, id: string) => ['order-outcome', storeId, id];

/** Keeps what became of a change with the order. */
export function reportOutcome(
  queryClient: QueryClient,
  storeId: string,
  id: string,
  outcome: Outcome,
) {
  const reported: Reported = { ...outcome, at: Date.now() };
  queryClient.setQueryData(outcomeKey(storeId, id), reported);
}

export const forgetOutcome = (queryClient: QueryClient, storeId: string, id: string) =>
  void queryClient.setQueryData(outcomeKey(storeId, id), null);

export const lastOutcomeOf = (queryClient: QueryClient, storeId: string, id: string) =>
  queryClient.getQueryData<Reported | null>(outcomeKey(storeId, id)) ?? null;

export const announceOutcome = ({ result, text }: Outcome) =>
  AccessibilityInfo.announceForAccessibility(`${outcomeTitles[result]}. ${text}`);

/** Reports what became of a change, for whichever of the order's screens is open. */
export function useReportOutcome(storeId: string, id: string) {
  const queryClient = useQueryClient();
  return (outcome: Outcome) => {
    reportOutcome(queryClient, storeId, id, outcome);
    announceOutcome(outcome);
  };
}

/**
 * What became of the last change to this order. "Check this order" stays until it is dismissed or a
 * newer change is reported, as it is what keeps someone from doing the same thing twice.
 */
export function useLastOutcome(storeId: string, id: string) {
  const queryClient = useQueryClient();
  const queryKey = outcomeKey(storeId, id);
  const [openedAt] = useState(Date.now);
  // Nothing is fetched: the query only holds what was reported, for as long as the app runs.
  const { data } = useQuery<Reported | null>({
    queryKey,
    queryFn: skipToken,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const isOldNews = data && data.result !== 'check' && openedAt - data.at > OLD_NEWS_MS;
  return {
    outcome: data && !isOldNews ? data : null,
    dismiss: () => queryClient.setQueryData(queryKey, null),
  };
}
