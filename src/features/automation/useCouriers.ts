import { useMe } from '@/features/auth';

/** Also the name of a courier that is no longer connected. */
export const useCourierName = (id: string) =>
  useMe().data?.couriers.find((courier) => courier.id === id)?.name ?? id;

/** The couriers that can be booked with right now. */
export const useCouriers = () =>
  (useMe().data?.couriers ?? []).filter(({ connected }) => connected);
