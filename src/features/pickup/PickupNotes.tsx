import { Button, Card, ErrorText, OfflineBanner, Text } from '@/shared/ui';

import { SheetReady } from './SheetReady';
import type { LoadSheets } from './useLoadSheet';
import type { SheetCourier } from './useSheetCouriers';
import type { Ticks } from './useTicks';
import type { WaitingParcels } from './useWaitingParcels';

type Props = {
  courier: SheetCourier;
  parcels: WaitingParcels;
  sheets: LoadSheets;
  ticks: Ticks;
};

/** What stands above the parcels: what became of the load sheet, and what to do with the list. */
export function PickupNotes({ courier, parcels, sheets, ticks }: Props) {
  const { sheet, failure } = sheets.news;
  const isAnyTicked = ticks.ticked.length > 0;
  return (
    <>
      {parcels.isOffline ? <OfflineBanner /> : <ErrorText message={parcels.outdated} />}
      {failure ? (
        <Card title={failure.title} tone="danger">
          <ErrorText message={failure.text} />
        </Card>
      ) : null}
      {sheet ? <SheetReady sheet={sheet} courier={courier.name} share={sheets.share} /> : null}
      {parcels.waiting?.length ? (
        <>
          <Text color="textMuted">
            {`The ${courier.name} rider signs this list. Tick the parcels you are handing over.`}
          </Text>
          <Button
            label={isAnyTicked ? 'Untick all' : 'Tick all'}
            variant="quiet"
            onPress={() => ticks.tickAll(!isAnyTicked)}
          />
        </>
      ) : null}
    </>
  );
}
