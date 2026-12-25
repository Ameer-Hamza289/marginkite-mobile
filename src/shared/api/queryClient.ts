import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';

import { ApiError } from './errors';
import { refetchWhenAppReturns } from './appFocus';

refetchWhenAppReturns();

export const queryDefaults = { retryDelay: 1000 };

const worthRetrying = new Set(['network', 'server']);

/** Reads are retried twice when trying again could help. Changes are never retried. */
export function createQueryClient(onUnauthorized: () => void) {
  const onError = (error: Error) => {
    if (!(error instanceof ApiError)) return;
    if (error.kind === 'unauthorized') onUnauthorized();
    // Their role may have changed, which decides what there is to see and to press.
    if (error.kind === 'forbidden') void client.invalidateQueries({ queryKey: ['me'] });
  };

  const client = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        retry: (failures, error) =>
          failures < 2 && error instanceof ApiError && worthRetrying.has(error.kind),
        retryDelay: () => queryDefaults.retryDelay,
      },
      mutations: { retry: false },
    },
  });
  return client;
}
