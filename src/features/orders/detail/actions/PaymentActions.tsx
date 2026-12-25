import { useRouter } from 'expo-router';

import { money } from '@/shared/format';
import { Button } from '@/shared/ui';

import { cancelParcel } from '../cancel/cancelParcel';
import { parcelsToCancel } from '../cancel/parcels';
import { isBeforeTheDoor } from '../figures';
import { sellsLabels } from '../booking/couriers';
import type { OrderContext } from '../OrderView';
import { Line, Section } from '../Section';
import { ChangeButton } from './ChangeButton';
import { type CodFix, rebook } from './changes';

export function AdvanceButton({ context }: { context: OrderContext }) {
  const router = useRouter();
  const { id, order } = context;
  if (!isBeforeTheDoor(order.stage) || order.order.outstanding <= 0.5) return null;

  const paidAhead = order.codFix?.paidAhead;
  const label = paidAhead
    ? `Customer paid ${money(paidAhead, context.currency)} in advance`
    : 'Record an advance';
  return (
    <Button
      label={label}
      variant={paidAhead ? 'secondary' : 'quiet'}
      onPress={() => router.push({ pathname: '/order/[id]/advance', params: { id } })}
    />
  );
}

function adviceFor({ courier, courierName, paidAhead }: CodFix, currency: string): string {
  const asks = paidAhead
    ? `Did the customer pay ${money(paidAhead, currency)} in advance? If so, record it. `
    : '';
  const ifPaid = asks && `${asks}Rebook only if they did not. `;
  if (sellsLabels(courier)) {
    return `${asks}A new ${courierName} label costs money again. If you need one, cancel this parcel first, then book the order again and pick a price.`;
  }
  return `${ifPaid}Rebooking works until ${courierName} picks the parcel up. After that, ask them to change the amount.`;
}

/** The first half of putting a bought label right. The order then waits to be booked again. */
function CancelLabelButton({ context, tracking }: { context: OrderContext; tracking: string }) {
  const parcel = parcelsToCancel(context.order).find((one) => one.tracking === tracking);
  if (!parcel) return null;
  const paidAhead = context.order.codFix?.paidAhead;
  const onlyIfUnpaid = paidAhead
    ? `Do this only if the customer did not pay ${money(paidAhead, context.currency)} in advance.`
    : undefined;
  return (
    <ChangeButton
      label={`Cancel parcel ${tracking}`}
      context={context}
      change={cancelParcel(context.order, parcel, onlyIfUnpaid)}
    />
  );
}

/** Shown until the booked parcel collects what is really unpaid: otherwise a customer can pay twice. */
export function WrongAmountSection({ context }: { context: OrderContext }) {
  const { order, currency } = context;
  const { codFix } = order;
  if (!codFix) return null;

  const due = money(codFix.due, currency);
  return (
    <Section title="Wrong amount on the parcel" tone="danger">
      <Line>
        {`${codFix.courierName} will ask the customer for ${money(codFix.parcel, currency)}, but ${due} is unpaid.`}
      </Line>
      <Line tone="muted">{adviceFor(codFix, currency)}</Line>
      {codFix.paidAhead ? <AdvanceButton context={context} /> : null}
      {sellsLabels(codFix.courier) ? (
        <CancelLabelButton context={context} tracking={codFix.tracking} />
      ) : (
        <ChangeButton
          label={`Rebook to collect ${due}`}
          context={context}
          change={rebook(order, codFix, currency)}
        />
      )}
    </Section>
  );
}
