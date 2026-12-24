import { useQuery } from '@tanstack/react-query';

import { useToken } from '@/features/auth';

import { newOrderApi } from './api';

export const setupKey = (storeId: string) => ['new-order-setup', storeId];

/** What an order can be made from. Read once for a form, so that prices do not move while it is filled in. */
export function useSetup(storeId: string) {
  const token = useToken();
  return useQuery({
    queryKey: setupKey(storeId),
    queryFn: () => newOrderApi.setup(token),
    staleTime: Infinity,
    gcTime: 0,
  });
}
