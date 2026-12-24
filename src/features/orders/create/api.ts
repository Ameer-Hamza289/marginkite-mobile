import { randomUUID } from 'expo-crypto';

import { request } from '@/shared/api';

import type { NewOrder } from './newOrder';
import { createdReply, setupReply } from './schemas';

const PATH = '/api/ops/new-order';
// The server reads all products from Shopify each time, and may talk to the courier too.
const timeoutMs = 90_000;

export const newOrderApi = {
  setup: (token: string) => request(PATH, { schema: setupReply, token, timeoutMs }),
  /** The id keeps a request that Android's network code sends again from making a second order. */
  create: (token: string, order: NewOrder) =>
    request(PATH, {
      schema: createdReply,
      token,
      body: order,
      headers: { 'Idempotency-Key': randomUUID() },
      timeoutMs,
    }),
};
