import { FigureRow } from '@/shared/ui';

import { ChangeButton } from '../actions/ChangeButton';
import type { OrderContext } from '../OrderView';
import { Line, Section } from '../Section';
import { cancelParcel } from './cancelParcel';
import { extraParcels } from './parcels';

/** The parcels of an order that has more of them than it should, each with a way to cancel it. */
export function ExtraParcelsSection({ context }: { context: OrderContext }) {
  const { order } = context;
  const parcels = extraParcels(order);
  if (!parcels.length) return null;

  const { cancelled } = order.order;
  const title = cancelled ? 'Still with the courier' : 'More than one parcel';
  const why = cancelled
    ? 'The order is cancelled, but this was not. Cancel it, or you may pay for its delivery.'
    : 'Cancel any extra parcel, or you may pay for it too.';
  return (
    <Section title={title}>
      <Line tone="warning">{why}</Line>
      {parcels.map((parcel) => (
        <Section key={`${parcel.courier} ${parcel.tracking}`} title={parcel.tracking}>
          <FigureRow label={parcel.courier} value={parcel.status ?? 'No status yet'} />
          <ChangeButton
            label={`Cancel parcel ${parcel.tracking}`}
            context={context}
            change={cancelParcel(order, parcel)}
          />
        </Section>
      ))}
    </Section>
  );
}
