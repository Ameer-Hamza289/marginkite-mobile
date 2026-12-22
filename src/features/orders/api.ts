import { request } from '@/shared/api';

import { detailReply } from './detail/schemas';
import { ordersReply, shopifyReply } from './schemas';

// A cold read pages through Shopify and asks couriers about every parcel on the road, which takes a busy
// store well over the usual limit. Giving up early would only start the same work again on the server.
const LIST_TIMEOUT_MS = 90_000;

export const ordersApi = {
  list: (token: string, { fresh }: { fresh?: boolean }) =>
    request(fresh ? '/api/ops/orders?refresh=1' : '/api/ops/orders', {
      schema: ordersReply,
      token,
      timeoutMs: LIST_TIMEOUT_MS,
    }),
  detail: (token: string, id: string, { fresh }: { fresh?: boolean }) =>
    request(`/api/ops/orders/${id}${fresh ? '?refresh=1' : ''}`, {
      schema: detailReply,
      token,
      timeoutMs: LIST_TIMEOUT_MS,
    }),
  shopify: (token: string, { fresh }: { fresh?: boolean }) =>
    request(fresh ? '/api/dashboard?refresh=1' : '/api/dashboard', { schema: shopifyReply, token }),
};
