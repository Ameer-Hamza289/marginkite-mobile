import { useQueryClient } from '@tanstack/react-query';
import { useNavigation, useRouter } from 'expo-router';
import { z } from 'zod';

import { useToken } from '@/features/auth';
import { request, useOneAtATime } from '@/shared/api';

import type { OrderContext } from '../OrderView';
import { orderKey } from '../useOrder';
import type { FollowUp } from './message';
import type { Channel } from './ways';

export const followUpReply = z.object({ ok: z.literal(true) });

/**
 * Has MarginKite remember that the courier was asked, then returns to the order. That note changes nothing
 * about the order, so this does not go the way of the changes that do, and it is safe to repeat.
 */
export function useMarkFollowedUp({ order, storeId, id }: OrderContext, followUp: FollowUp) {
  const token = useToken();
  const router = useRouter();
  const navigation = useNavigation();
  const queryClient = useQueryClient();

  const mark = async (channel: Channel) => {
    const { kind, title } = followUp;
    const parcel = { tracking: order.tracking, kind, title, order: order.order.name };
    const body = { channel, items: [parcel] };
    await request('/api/ops/followups', { schema: followUpReply, token, body });
  };

  return useOneAtATime(async (channel: Channel) => {
    try {
      await mark(channel);
    } finally {
      // Also after a failure, as it may have been remembered all the same.
      void queryClient.invalidateQueries({ queryKey: ['orders', storeId] });
      void queryClient.invalidateQueries({ queryKey: orderKey(storeId, id) });
    }
    // The person may have gone elsewhere meanwhile.
    if (navigation.isFocused()) router.dismissTo({ pathname: '/order/[id]', params: { id } });
  });
}
