import { request, requestPdf } from '@/shared/api';

import { pickupReply } from './schemas';

// The server asks the courier, which can take a while.
const TIMEOUT_MS = 45_000;

export const pickupApi = {
  waiting: (token: string, courier: string) =>
    request(`/api/ops/pickup?courier=${encodeURIComponent(courier)}`, {
      schema: pickupReply,
      token,
      timeoutMs: TIMEOUT_MS,
    }),

  makeSheet: (token: string, courier: string, tracking: string[]) =>
    requestPdf(`/api/couriers/${encodeURIComponent(courier)}/load-sheet`, {
      token,
      body: { tracking },
      timeoutMs: TIMEOUT_MS,
    }),
};
