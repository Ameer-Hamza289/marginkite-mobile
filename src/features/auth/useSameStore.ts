import { useQueryClient } from '@tanstack/react-query';

import { ApiError, apiError, useStoreCheck } from '@/shared/api';

import { authApi } from './api';
import { useToken } from './useToken';

/**
 * Asks the server whose store is open right now, and fails when that is no longer this one. The answer is
 * kept, so that whoever got another role meanwhile sees the pages of that role.
 */
export function useOpenStore(storeId: string) {
  const token = useToken();
  const queryClient = useQueryClient();
  const ofThisStore = useStoreCheck(storeId);

  return async () => {
    const me = await queryClient.fetchQuery({
      queryKey: ['me'],
      queryFn: () => authApi.me(token),
      staleTime: 0,
    });
    // Without a store, someone was taken off its team: that is another store too.
    ofThisStore({ storeId: me.store?.id ?? 'none' });
    return me;
  };
}

const wasAnswered = new Set(['refused', 'forbidden', 'rate-limited', 'unauthorized']);

/**
 * To wait for right before a change. The server makes it in whichever store the session is on, which is
 * another one for someone who was taken off this one's team.
 */
export function useSameStore(storeId: string) {
  const openStore = useOpenStore(storeId);

  return async () => {
    try {
      await openStore();
    } catch (error) {
      if (error instanceof ApiError && wasAnswered.has(error.kind)) throw error;
      // The change itself was not sent yet, so nobody has to wonder whether it was made.
      const why = error instanceof Error ? error.message : '';
      throw apiError('refused', `${why} Nothing was changed.`.trim());
    }
  };
}
