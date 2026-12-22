import { useQuery } from '@tanstack/react-query';

import { authApi } from './api';
import { useSession } from './SessionProvider';

/** The signed-in person and their stores. */
export function useMe() {
  const { state } = useSession();
  const token = state.status === 'signedIn' ? state.token : '';

  return useQuery({
    queryKey: ['me', token],
    queryFn: () => authApi.me(token),
    enabled: token !== '',
  });
}
