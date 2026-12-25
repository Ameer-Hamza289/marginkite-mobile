import { useState } from 'react';

import { Button, TextField } from '@/shared/ui';

import { type OrderContext, OrderView } from '../OrderView';
import { OrderScroll } from '../OrderScroll';
import { Line, Section } from '../Section';
import type { NewAddress } from './api';
import { ChangeForm } from './ChangeForm';
import { saveAddress } from './changes';
import { useSubmit } from './useSubmit';

type Problems = Partial<Record<keyof NewAddress, string>>;

// The same rules as the server, so a slip is caught before anything is sent.
function problemsOf({ address1, city }: NewAddress): Problems {
  return {
    ...(address1.length < 5 ? { address1: 'Enter the full address' } : {}),
    ...(city ? {} : { city: 'Enter the city' }),
  };
}

function AddressForm(context: OrderContext) {
  const { order } = context;
  const { address } = order.order;
  const [address1, setAddress1] = useState(address.address1 ?? '');
  const [address2, setAddress2] = useState(address.address2 ?? '');
  const [city, setCity] = useState(address.city ?? '');
  const [problems, setProblems] = useState<Problems>({});
  const isChanged =
    address1 !== (address.address1 ?? '') ||
    address2 !== (address.address2 ?? '') ||
    city !== (address.city ?? '');
  const { submit, busy, disabled } = useSubmit(context, isChanged);

  const save = () => {
    const next = { address1: address1.trim(), address2: address2.trim(), city: city.trim() };
    const found = problemsOf(next);
    setProblems(found);
    if (!Object.keys(found).length) void submit(saveAddress(order, next));
  };

  return (
    <>
      <Section title={order.order.name}>
        <TextField
          label="House, street, area"
          value={address1}
          onChangeText={setAddress1}
          error={problems.address1}
          multiline
        />
        <TextField label="Landmark (optional)" value={address2} onChangeText={setAddress2} />
        <TextField label="City" value={city} onChangeText={setCity} error={problems.city} />
      </Section>
      <Button label="Save address" loading={busy} disabled={disabled} onPress={save} />
    </>
  );
}

export function AddressScreen() {
  return (
    <OrderView title="Address">
      {(context) =>
        context.order.address ? (
          <ChangeForm context={context} form={AddressForm} />
        ) : (
          <OrderScroll context={context}>
            <Line>
              This address can no longer be changed here. If a parcel is booked, give the new
              address to the courier.
            </Line>
          </OrderScroll>
        )
      }
    </OrderView>
  );
}
