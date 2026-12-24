import { useState } from 'react';

import type { Parcel } from './schemas';
import type { SheetNews } from './sheetNews';

/** Which parcels go on the next sheet: all that are not on one yet, until the person changes it. */
export function useTicks(waiting: Parcel[] | undefined, { made, unclear }: SheetNews) {
  const [changed, setChanged] = useState<ReadonlyMap<string, boolean>>(new Map());
  const all = (waiting ?? []).map(({ tracking }) => tracking);
  const isSent = (tracking: string) => made.includes(tracking) || unclear.includes(tracking);
  const isTicked = (tracking: string) => changed.get(tracking) ?? !isSent(tracking);

  const setAll = (parcels: string[], ticked: boolean) =>
    setChanged((before) => new Map([...before, ...parcels.map((one) => [one, ticked] as const)]));

  return {
    ticked: all.filter(isTicked),
    isTicked,
    isSent,
    toggle: (tracking: string) => setAll([tracking], !isTicked(tracking)),
    tickAll: (ticked: boolean) => setAll(all, ticked),
    /** Once sent, a parcel is ticked again only by hand. */
    forget: (parcels: string[]) =>
      setChanged((before) => new Map([...before].filter(([one]) => !parcels.includes(one)))),
  };
}

export type Ticks = ReturnType<typeof useTicks>;
