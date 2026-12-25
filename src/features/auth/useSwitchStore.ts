import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ApiError } from '@/shared/api';

import { authApi } from './api';
import { useToken } from './useToken';

/** Makes a change that opens another store, and loads everything again: it belonged to the one before. */
export function useOpenAnotherStore<Input>(
  open: (token: string, input: Input) => Promise<unknown>,
) {
  const token = useToken();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: Input) => open(token, input),
    // A clear refusal changed nothing; after any other failure the server may have switched anyway.
    onSettled: (_reply, error) => {
      const refused = error instanceof ApiError && ['refused', 'forbidden'].includes(error.kind);
      if (refused) return;
      void queryClient.resetQueries();
      // Only who and where they are is waited for. A whole store's figures can take long.
      return queryClient.refetchQueries({ queryKey: ['me'] }, { cancelRefetch: false });
    },
  });
}

export const useSwitchStore = () => useOpenAnotherStore(authApi.switchStore);
