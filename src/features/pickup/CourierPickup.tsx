import type { ReactNode } from 'react';

import { ErrorState, LoadingState, questions, Text } from '@/shared/ui';

import { countOf } from './countOf';
import { MakeSheetBar } from './MakeSheetBar';
import { ParcelList } from './ParcelList';
import { PickupNotes } from './PickupNotes';
import { useLoadSheet } from './useLoadSheet';
import type { SheetCourier } from './useSheetCouriers';
import { useTicks } from './useTicks';
import { useWaitingParcels } from './useWaitingParcels';

type Props = {
  store: { id: string; currency: string; timezone: string };
  courier: SheetCourier;
  /** The way to another courier, if there is one. */
  choice: ReactNode;
  /** `reloadStore` also reads which couriers are connected. */
  reloadStore: () => unknown;
};

/** Asks only when some of the parcels are, or may be, on an earlier sheet. */
async function isMeant(repeated: number, courier: string) {
  if (!repeated) return true;
  return questions.ask({
    title: 'Make another load sheet?',
    text: `${countOf(repeated)} may already be on one. The ${courier} rider would find them on both.`,
    yes: 'Make another',
  });
}

/** The parcels one courier still has to collect, ticked for its load sheet. */
export function CourierPickup({ store, courier, choice, reloadStore }: Props) {
  const parcels = useWaitingParcels(store.id, courier.id);
  const { waiting, error, reload } = parcels;
  const sheets = useLoadSheet(store, courier, reload);
  const ticks = useTicks(waiting, sheets.news);

  const refresh = () => {
    void reloadStore();
    void reload();
  };
  const make = async () => {
    const chosen = ticks.ticked;
    if (!(await isMeant(chosen.filter(ticks.isSent).length, courier.name))) return;
    ticks.forget(chosen);
    sheets.make(chosen);
  };

  if (!waiting && !error) return <LoadingState label={`Asking ${courier.name} for your parcels`} />;

  const empty =
    waiting || !error ? (
      <Text color="textMuted">{`No parcels are waiting for the ${courier.name} rider.`}</Text>
    ) : (
      <ErrorState message={error.message} onRetry={refresh} />
    );
  return (
    <>
      <ParcelList
        parcels={waiting}
        currency={store.currency}
        ticks={ticks}
        news={sheets.news}
        refreshing={parcels.refreshing}
        onRefresh={refresh}
        header={
          <>
            {choice}
            <PickupNotes courier={courier} parcels={parcels} sheets={sheets} ticks={ticks} />
          </>
        }
        empty={empty}
      />
      {waiting?.length ? (
        <MakeSheetBar
          count={ticks.ticked.length}
          making={sheets.making}
          // An old list could hold parcels that have left.
          disabled={error !== null}
          onMake={() => void make()}
        />
      ) : null}
    </>
  );
}
