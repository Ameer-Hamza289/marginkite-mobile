import { useMutation, useQueryClient } from '@tanstack/react-query';

import { authApi } from './api';
import { useSession } from './SessionProvider';

export function useSwitchStore() {
  const { state } = useSession();
  const queryClient = useQueryClient();
  const token = state.status === 'signedIn' ? state.token : '';

  return useMutation({
    mutationFn: (storeId: string) => authApi.switchStore(token, storeId),
    // Everything loaded so far belonged to the previous store.
    onSuccess: () => queryClient.resetQueries(),
  });
}
