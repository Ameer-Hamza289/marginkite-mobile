import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth';
import { dayIn } from '@/shared/format';

import { homeApi } from './api';

function useToken() {
  const { state } = useSession();
  return state.status === 'signedIn' ? state.token : '';
}

/** The figures of today, the store's today. */
export function useToday(timezone: string) {
  const token = useToken();
  const day = dayIn(timezone, new Date());
  return useQuery({ queryKey: ['dashboard', day], queryFn: () => homeApi.dashboard(token, day) });
}

export function useLast30Days() {
  const token = useToken();
  return useQuery({ queryKey: ['dashboard', '30-days'], queryFn: () => homeApi.dashboard(token) });
}

export function useTaskCounts() {
  const token = useToken();
  return useQuery({ queryKey: ['task-counts'], queryFn: () => homeApi.taskCounts(token) });
}
