import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ApiError } from '@/shared/api';

import { authApi } from './api';
import { useSession } from './SessionProvider';

export function useSwitchStore() {
  const { state } = useSession();
  const queryClient = useQueryClient();
  const token = state.status === 'signedIn' ? state.token : '';

  return useMutation({
    mutationFn: (storeId: string) => authApi.switchStore(token, storeId),
    // Everything loaded so far belonged to the previous store. A clear refusal changed nothing; after
    // any other failure the server may have switched anyway, so everything is loaded again.
    onSettled: (_reply, error) => {
      const refused = error instanceof ApiError && ['refused', 'forbidden'].includes(error.kind);
      if (refused) return;
      void queryClient.resetQueries();
      // Only who and where they are is waited for. A whole store's figures can take long.
      return queryClient.refetchQueries({ queryKey: ['me'] }, { cancelRefetch: false });
    },
  });
}
