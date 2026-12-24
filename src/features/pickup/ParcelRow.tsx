import { money } from '@/shared/format';
import { TickRow } from '@/shared/ui';

import type { Parcel } from './schemas';

type Props = {
  parcel: Parcel;
  currency: string;
  ticked: boolean;
  isOnSheet: boolean;
  onToggle: () => void;
};

const joined = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(' · ');

/** A parcel that can be ticked for the load sheet. */
export function ParcelRow({ parcel, currency, ticked, isOnSheet, onToggle }: Props) {
  const { tracking, order, customer, city, status, cod } = parcel;
  const title = joined(order || tracking, customer);
  const details = joined(order ? tracking : null, city, isOnSheet ? 'On your load sheet' : status);
  const collects = cod ? money(cod, currency) : 'Paid';

  return (
    <TickRow title={title} details={details} value={collects} ticked={ticked} onToggle={onToggle} />
  );
}
