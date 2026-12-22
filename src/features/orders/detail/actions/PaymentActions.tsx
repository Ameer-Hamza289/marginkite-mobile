import { useRouter } from 'expo-router';

import { money } from '@/shared/format';
import { Button } from '@/shared/ui';

import { isBeforeTheDoor } from '../figures';
import type { OrderContext } from '../OrderView';
import { Line, Section } from '../Section';
import { ChangeButton } from './ChangeButton';
import { rebook } from './changes';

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
      variant="secondary"
      onPress={() => router.push({ pathname: '/order/[id]/advance', params: { id } })}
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
    <Section title="Wrong amount on the parcel">
      <Line tone="warning">
        {`${codFix.courierName} will ask the customer for ${money(codFix.parcel, currency)}, but ${due} is unpaid.`}
      </Line>
      <Line tone="muted">
        {`Rebooking works until ${codFix.courierName} picks the parcel up. After that, ask them to change the amount.`}
      </Line>
      {codFix.paidAhead ? <AdvanceButton context={context} /> : null}
      <ChangeButton
        label={`Rebook to collect ${due}`}
        context={context}
        change={rebook(order, codFix, currency)}
      />
    </Section>
  );
}
