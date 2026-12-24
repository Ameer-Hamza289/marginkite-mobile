import { useToken } from '@/features/auth';
import { ApiError, useReloadable } from '@/shared/api';

import { pickupApi } from './api';

/** The parcels waiting for a courier's rider. */
export function useWaitingParcels(storeId: string, courier: string) {
  const token = useToken();
  const query = useReloadable(['pickup', storeId, courier], () =>
    pickupApi.waiting(token, courier),
  );
  const { data, error } = query;

  return {
    waiting: data,
    error,
    isOffline: error instanceof ApiError && error.kind === 'network',
    /** Why the parcels on screen may no longer be the latest. */
    outdated: data ? error?.message : undefined,
    refreshing: query.isRefetching,
    reload: query.reload,
  };
}

export type WaitingParcels = ReturnType<typeof useWaitingParcels>;
