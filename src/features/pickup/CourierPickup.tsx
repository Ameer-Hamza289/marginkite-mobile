import { ErrorState, LoadingState, Text } from '@/shared/ui';

import { MakeSheetBar } from './MakeSheetBar';
import { ParcelList } from './ParcelList';
import { PickupNotes } from './PickupNotes';
import { useLoadSheet } from './useLoadSheet';
import type { SheetCourier } from './useSheetCouriers';
import { useWaitingParcels } from './useWaitingParcels';

type Props = {
  store: { id: string; currency: string; timezone: string };
  courier: SheetCourier;
  couriers: SheetCourier[];
  onChooseCourier: (id: string) => void;
};

/** The parcels one courier still has to collect, ticked for its load sheet. */
export function CourierPickup({ store, courier, ...choice }: Props) {
  const parcels = useWaitingParcels(store.id, courier.id);
  const { make, making, sheet, failure } = useLoadSheet(store, courier, parcels.reload);
  const { waiting, ticked, error, reload } = parcels;

  if (!waiting && !error) return <LoadingState label={`Asking ${courier.name} for your parcels`} />;

  return (
    <>
      <ParcelList
        parcels={parcels}
        currency={store.currency}
        header={
          <PickupNotes
            {...choice}
            courier={courier}
            parcels={parcels}
            sheet={sheet}
            failure={failure}
          />
        }
        empty={
          waiting || !error ? (
            <Text color="textMuted">{`No parcels are waiting for the ${courier.name} rider.`}</Text>
          ) : (
            <ErrorState message={error.message} onRetry={() => void reload()} />
          )
        }
      />
      {waiting?.length ? (
        <MakeSheetBar count={ticked.length} making={making} onMake={() => make(ticked)} />
      ) : null}
    </>
  );
}
