import { isManager, type Me, useToken } from '@/features/auth';
import { useReloadable } from '@/shared/api';

import { type Approvals, APPROVALS, readApprovals } from './api';

const noApprovals: Approvals = { approvals: [], canDecide: false };

/**
 * What waits for approval. It is read apart from the rest of the page, which still shows when only this
 * cannot be read. The server shows it only to those who run the store.
 */
export function useApprovals({ id, role }: NonNullable<Me['store']>) {
  const token = useToken();
  const mayRead = isManager(role);
  const query = useReloadable([APPROVALS, id], async () =>
    mayRead ? readApprovals(token) : noApprovals,
  );
  const { data, error, isFetching, reload, readNow } = query;
  /** Undefined until they are read, and while the last read failed: what is shown may be old then. */
  const known = error ? undefined : data;
  return { data, known, error, isFetching, reload, readNow };
}

export type ApprovalsRead = ReturnType<typeof useApprovals>;
