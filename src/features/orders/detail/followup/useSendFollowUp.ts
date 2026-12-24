import { useQueryClient } from '@tanstack/react-query';
import { useNavigation, useRouter } from 'expo-router';
import { z } from 'zod';

import { useToken } from '@/features/auth';
import { request, useOneAtATime } from '@/shared/api';
import { type Question, questions } from '@/shared/ui';

import type { OrderContext } from '../OrderView';
import type { OrderDetail } from '../schemas';
import { orderKey } from '../useOrder';
import type { FollowUp, Message } from './message';
import type { Way } from './ways';

export const followUpReply = z.object({ ok: z.literal(true) });

/** The phone cannot see whether a message really went out. */
const wasItSent = ({ order, courierName }: OrderDetail): Question => ({
  title: 'Did you send it?',
  text: `MarginKite then marks ${order.name} as followed up, and tells you when ${courierName || 'the courier'} has done nothing for another 24 hours.`,
  yes: 'Yes, I sent it',
  no: 'Not sent',
});

/**
 * Opens the message in another app, then has MarginKite remember that the courier was asked. That note
 * changes nothing about the order, so this does not go the way of the changes that do.
 */
export function useSendFollowUp({ order, storeId, id }: OrderContext, { kind, title }: FollowUp) {
  const token = useToken();
  const router = useRouter();
  const navigation = useNavigation();
  const queryClient = useQueryClient();

  return useOneAtATime(async ({ way, message }: { way: Way; message: Message }) => {
    if (!(await way.open(message))) return;
    if (!(await questions.ask(wasItSent(order)))) return;
    const parcel = { tracking: order.tracking, kind, title, order: order.order.name };
    await request('/api/ops/followups', {
      schema: followUpReply,
      token,
      body: { channel: way.channel, items: [parcel] },
    });
    void queryClient.invalidateQueries({ queryKey: ['orders', storeId] });
    void queryClient.invalidateQueries({ queryKey: orderKey(storeId, id) });
    // The person may have gone elsewhere meanwhile.
    if (navigation.isFocused()) router.dismissTo({ pathname: '/order/[id]', params: { id } });
  });
}
