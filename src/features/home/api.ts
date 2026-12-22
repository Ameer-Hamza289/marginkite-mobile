import { request } from '@/shared/api';

import { dashboardReply, taskCountsReply } from './schemas';

export const homeApi = {
  /** One day when given, otherwise the server's default of the last 30 days. */
  dashboard: (token: string, day?: string) =>
    request(day ? `/api/dashboard?from=${day}&to=${day}` : '/api/dashboard', {
      schema: dashboardReply,
      token,
    }),
  taskCounts: (token: string) => request('/api/ops/orders', { schema: taskCountsReply, token }),
};
