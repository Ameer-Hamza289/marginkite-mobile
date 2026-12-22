import { request } from '@/shared/api';

import { dashboardReply, taskCountsReply } from './schemas';

// The server keeps its answers for a few minutes; `refresh` asks it to fetch again.
function withQuery(path: string, params: Record<string, string | undefined>) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) => `${name}=${value}`)
    .join('&');
  return query ? `${path}?${query}` : path;
}

export const homeApi = {
  /** One day when given, otherwise the server's default of the last 30 days. */
  dashboard: (token: string, { day, fresh }: { day?: string; fresh?: boolean }) =>
    request(withQuery('/api/dashboard', { from: day, to: day, refresh: fresh ? '1' : undefined }), {
      schema: dashboardReply,
      token,
    }),
  taskCounts: (token: string, { fresh }: { fresh?: boolean }) =>
    request(withQuery('/api/ops/orders', { refresh: fresh ? '1' : undefined }), {
      schema: taskCountsReply,
      token,
    }),
};
