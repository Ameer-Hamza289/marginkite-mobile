import { z } from 'zod';

import { ApiError, apiError, request } from '@/shared/api';

export const savedReply = z.object({ kinds: z.array(z.string()) });
export const doneReply = z.object({ ok: z.literal(true) });

/** A server from before this answers that there is no such thing. */
const explain = (error: unknown): never => {
  const isUnknown = error instanceof ApiError && error.status === 404;
  throw isUnknown ? apiError('refused', 'MarginKite cannot send notifications yet.', 404) : error;
};

export const deviceApi = {
  /** Repeating this does no harm: the phone is remembered once, with the latest choice. */
  save: (token: string, address: string, kinds: string[]) =>
    request('/api/push/device', {
      schema: savedReply,
      method: 'PUT',
      token,
      body: { token: address, kinds },
    }).catch(explain),
  forget: (token: string, address: string) =>
    request('/api/push/device', {
      schema: doneReply,
      method: 'DELETE',
      token,
      body: { token: address },
    }).catch(explain),
};
