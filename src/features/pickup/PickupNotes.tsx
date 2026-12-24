import { Card, ChoiceList, ErrorText, OfflineBanner, Text } from '@/shared/ui';

import { SheetReady } from './SheetReady';
import type { Sheet } from './useLoadSheet';
import type { SheetCourier } from './useSheetCouriers';
import type { WaitingParcels } from './useWaitingParcels';

type Props = {
  courier: SheetCourier;
  couriers: SheetCourier[];
  onChooseCourier: (id: string) => void;
  parcels: WaitingParcels;
  sheet?: Sheet;
  failure?: string;
};

/** What stands above the parcels: the choice of courier, and what became of the load sheet. */
export function PickupNotes({ courier, couriers, onChooseCourier, ...notes }: Props) {
  const { parcels, sheet, failure } = notes;
  return (
    <>
      {couriers.length > 1 ? (
        <Card title="Courier">
          <ChoiceList choices={couriers} chosen={courier.id} onChoose={onChooseCourier} />
        </Card>
      ) : null}
      {parcels.isOffline ? <OfflineBanner /> : <ErrorText message={parcels.outdated} />}
      {sheet ? <SheetReady sheet={sheet} courier={courier.name} /> : null}
      <ErrorText message={failure} />
      {parcels.waiting?.length ? (
        <Text color="textMuted">
          {`The ${courier.name} rider signs this list. Tick the parcels you are handing over.`}
        </Text>
      ) : null}
    </>
  );
}
