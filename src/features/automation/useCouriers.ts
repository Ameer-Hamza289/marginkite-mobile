import { useMe } from '@/features/auth';

/** The couriers that can be booked with right now. */
export const useCouriers = () =>
  (useMe().data?.couriers ?? []).filter(({ connected }) => connected);
