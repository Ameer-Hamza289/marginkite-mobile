import { useState } from 'react';

import { Button, ChoiceList, ErrorText, TextField } from '@/shared/ui';

import { ChangeForm } from '../actions/ChangeForm';
import { useSubmit } from '../actions/useSubmit';
import { OrderScroll } from '../OrderScroll';
import { type OrderContext, OrderView } from '../OrderView';
import { Line, Section } from '../Section';
import { fulfilWith, trackingNumberFacts } from './changes';
import { parcelChoices, readTrackingNumber, takesTrackingNumber } from './trackingNumber';

type FieldProps = { value: string; onChange: (value: string) => void; problem?: string };

function ParcelField(props: FieldProps & { choices: ReturnType<typeof parcelChoices> }) {
  const { choices, value, onChange, problem } = props;
  return (
    <>
      <Line tone="muted">Choose the parcel the customer gets.</Line>
      <ChoiceList choices={choices} chosen={value} onChoose={onChange} />
      <ErrorText message={problem} />
    </>
  );
}

function NumberField({ value, onChange, problem }: FieldProps) {
  return (
    <>
      <TextField
        label="Tracking number"
        value={value}
        onChangeText={onChange}
        error={problem}
        autoCapitalize="characters"
        autoCorrect={false}
        testID="tracking-number"
      />
      <Line tone="muted">
        It is on the label. The customer’s link opens the tracking page set on the web dashboard.
      </Line>
    </>
  );
}

function TrackingNumberForm(context: OrderContext) {
  const { order } = context;
  const choices = parcelChoices(order);
  const [value, setValue] = useState('');
  const [problem, setProblem] = useState<string>();
  const { submit, busy, disabled } = useSubmit(context);

  const change = (next: string) => {
    setValue(next);
    setProblem(undefined);
  };

  const send = () => {
    if (choices.length) {
      if (value) void submit(fulfilWith(order, value));
      else setProblem('Choose one of the parcels first');
      return;
    }
    const read = readTrackingNumber(value);
    if ('problem' in read) setProblem(read.problem);
    else void submit(fulfilWith(order, read.tracking));
  };

  const field = { value, onChange: change, problem };
  return (
    <>
      <Section title={order.order.name}>
        {choices.length ? <ParcelField {...field} choices={choices} /> : <NumberField {...field} />}
      </Section>
      <Button label="Mark fulfilled" loading={busy} disabled={disabled} onPress={send} />
    </>
  );
}

function TrackingNumber(context: OrderContext) {
  // Decided once: a courier that does not answer the next read must not wipe what was typed.
  const [isPossible] = useState(() => takesTrackingNumber(context.order));

  if (isPossible) {
    return <ChangeForm context={context} form={TrackingNumberForm} restsOn={trackingNumberFacts} />;
  }
  return (
    <OrderScroll context={context}>
      <Line>This order takes no tracking number now.</Line>
    </OrderScroll>
  );
}

export function TrackingNumberScreen() {
  return (
    <OrderView title="Tracking number">{(context) => <TrackingNumber {...context} />}</OrderView>
  );
}
