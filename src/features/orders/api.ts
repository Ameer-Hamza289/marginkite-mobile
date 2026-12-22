import { request } from '@/shared/api';

import { ordersReply, shopifyReply } from './schemas';

export const ordersApi = {
  list: (token: string, { fresh }: { fresh?: boolean }) =>
    request(fresh ? '/api/ops/orders?refresh=1' : '/api/ops/orders', {
      schema: ordersReply,
      token,
    }),
  shopify: (token: string, { fresh }: { fresh?: boolean }) =>
    request(fresh ? '/api/dashboard?refresh=1' : '/api/dashboard', { schema: shopifyReply, token }),
};
