import { useState } from 'react';

import { Button, TextField } from '@/shared/ui';

import { ChangeForm } from '../actions/ChangeForm';
import { useSubmit } from '../actions/useSubmit';
import { OrderScroll } from '../OrderScroll';
import { type OrderContext, OrderView } from '../OrderView';
import { Line, Section } from '../Section';
import { askToDeliverAgain, attemptFacts, canAskAgain } from './changes';

function ReattemptForm(context: OrderContext) {
  const { order, currency } = context;
  const [note, setNote] = useState('');
  const { submit, busy, disabled } = useSubmit(context, note !== '');

  return (
    <>
      <Section title={order.order.name}>
        <Line>{order.attempt?.label}</Line>
        <TextField
          label="Note for the rider (optional)"
          value={note}
          onChangeText={setNote}
          maxLength={500}
          multiline
        />
        <Line tone="muted">
          Such as a better time, a landmark or another phone number of the customer.
        </Line>
      </Section>
      <Button
        label="Send request"
        loading={busy}
        disabled={disabled}
        onPress={() => void submit(askToDeliverAgain(order, note.trim(), currency))}
      />
    </>
  );
}

function Reattempt(context: OrderContext) {
  // Decided once: a courier that does not answer the next read must not wipe the note being typed.
  const [isPossible] = useState(() => canAskAgain(context.order));

  if (isPossible) {
    return <ChangeForm context={context} form={ReattemptForm} restsOn={attemptFacts} />;
  }
  return (
    <OrderScroll context={context}>
      <Line>The courier takes no request for this parcel now.</Line>
    </OrderScroll>
  );
}

export function ReattemptScreen() {
  return <OrderView title="Deliver again">{(context) => <Reattempt {...context} />}</OrderView>;
}
