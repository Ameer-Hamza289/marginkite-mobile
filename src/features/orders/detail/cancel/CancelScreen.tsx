import { useState } from 'react';

import { Button, ChoiceList, SwitchRow, TextField } from '@/shared/ui';

import { ChangeForm } from '../actions/ChangeForm';
import { useSubmit } from '../actions/useSubmit';
import { OrderScroll } from '../OrderScroll';
import { type OrderContext, OrderView } from '../OrderView';
import { Line, Section } from '../Section';
import { type Cancellation, cancelOrder, reasons } from './changes';
import { canCancel, parcelFacts } from './parcels';

function CancelForm(context: OrderContext) {
  const { order, currency } = context;
  const [reason, setReason] = useState<Cancellation['reason']>('CUSTOMER');
  const [note, setNote] = useState('');
  const [restock, setRestock] = useState(true);
  const [notify, setNotify] = useState(false);
  const isChanged = reason !== 'CUSTOMER' || note !== '' || !restock || notify;
  const { submit, busy, disabled } = useSubmit(context, isChanged);

  const cancel = () =>
    void submit(cancelOrder(order, { reason, note: note.trim(), restock, notify }, currency));

  return (
    <>
      <Section title="Why is it cancelled?">
        <ChoiceList choices={reasons} chosen={reason} onChoose={setReason} />
        <TextField
          label="Note for your team (optional)"
          value={note}
          onChangeText={setNote}
          maxLength={255}
        />
      </Section>
      <Section title="What else should happen?">
        <SwitchRow label="Put items back in stock" value={restock} onChange={setRestock} />
        <SwitchRow label="Email the customer" value={notify} onChange={setNotify} />
      </Section>
      <Button
        label={`Cancel ${order.order.name}`}
        variant="danger"
        loading={busy}
        disabled={disabled}
        onPress={cancel}
      />
    </>
  );
}

export function CancelScreen() {
  return (
    <OrderView title="Cancel order">
      {(context) =>
        canCancel(context.order) ? (
          <ChangeForm context={context} form={CancelForm} restsOn={parcelFacts} />
        ) : (
          <OrderScroll context={context}>
            <Line>This order can no longer be cancelled here.</Line>
          </OrderScroll>
        )
      }
    </OrderView>
  );
}
