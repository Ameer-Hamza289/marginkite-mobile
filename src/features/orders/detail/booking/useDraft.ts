import { useQuery } from '@tanstack/react-query';

import { useToken } from '@/features/auth';
import { useStoreCheck } from '@/shared/api';

import { ordersApi } from '../../api';
import type { OrderContext } from '../OrderView';

/**
 * The booking the server prepares for one courier. The order already carries one for the store's own
 * choice; another courier's is read once, when picked, so it does not change under what is being typed.
 */
export function useDraft({ storeId, id, order }: OrderContext, courier: string) {
  const token = useToken();
  const ofThisStore = useStoreCheck(storeId);
  const own = order.draft?.courier === courier ? order.draft : null;

  const query = useQuery({
    queryKey: ['booking-draft', storeId, id, courier],
    queryFn: async () => ofThisStore(await ordersApi.detail(token, id, courier)).draft ?? null,
    enabled: !own,
    staleTime: Infinity,
    gcTime: 0,
  });

  return {
    // Null is an answer: the order has no booking to prepare any more.
    draft: query.data === undefined ? (own ?? undefined) : query.data,
    loading: query.isFetching,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
