import { useState } from 'react';

import { useToken } from '@/features/auth';
import { ApiError, useReloadable } from '@/shared/api';

import { pickupApi } from './api';

/** The parcels waiting for a courier's rider. All are ticked until the person leaves one out. */
export function useWaitingParcels(storeId: string, courier: string) {
  const token = useToken();
  const [leftOut, setLeftOut] = useState<ReadonlySet<string>>(new Set());
  const query = useReloadable(['pickup', storeId, courier], () =>
    pickupApi.waiting(token, courier),
  );
  const isTicked = (tracking: string) => !leftOut.has(tracking);

  const toggle = (tracking: string) =>
    setLeftOut((before) => {
      const after = new Set(before);
      if (!after.delete(tracking)) after.add(tracking);
      return after;
    });

  return {
    waiting: query.data,
    ticked: (query.data ?? []).map(({ tracking }) => tracking).filter(isTicked),
    isTicked,
    toggle,
    error: query.error,
    /** Why the parcels on screen may no longer be the latest. */
    outdated: query.data ? query.error?.message : undefined,
    isOffline: query.error instanceof ApiError && query.error.kind === 'network',
    refreshing: query.isRefetching,
    reload: query.reload,
  };
}

export type WaitingParcels = ReturnType<typeof useWaitingParcels>;
