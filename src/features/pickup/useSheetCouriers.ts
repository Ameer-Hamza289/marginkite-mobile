import { useMe } from '@/features/auth';

/** The connected couriers whose riders sign a load sheet. */
export function useSheetCouriers() {
  const couriers = useMe().data?.couriers ?? [];
  return couriers.filter(({ connected, caps }) => connected && caps.loadSheet);
}

export type SheetCourier = ReturnType<typeof useSheetCouriers>[number];
