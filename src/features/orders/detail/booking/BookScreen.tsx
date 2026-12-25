import { useState } from 'react';

import { ErrorState, LoadingState } from '@/shared/ui';

import { ChangeForm } from '../actions/ChangeForm';
import { OrderScroll } from '../OrderScroll';
import { type OrderContext, OrderView } from '../OrderView';
import { Line } from '../Section';
import { RiskSection, WarningsSection } from '../StatusSections';
import { BookingForm, type Corrections } from './BookingForm';
import { CourierPicker } from './CourierPicker';
import { sellsLabels } from './couriers';
import { bookingFacts } from './changes';
import { LabelForm } from './label/LabelForm';
import type { BookingDraft, Courier } from './schemas';
import { useDraft } from './useDraft';

type DraftProps = {
  context: OrderContext;
  courier: Courier;
  corrections: Corrections;
  onCorrect: (corrections: Corrections) => void;
};

/** Also without the server's word: a label booked with the courier form would spend money unseen. */
const isLabelSale = (draft: BookingDraft, courier: Courier) =>
  Boolean(draft.rates) || sellsLabels(courier.id);

/** The booking form once the server has prepared it for this courier. */
function CourierDraft({ context, courier, ...form }: DraftProps) {
  const { draft, loading, error, retry } = useDraft(context, courier.id);

  if (loading) return <LoadingState label={`Preparing the ${courier.name} booking`} />;
  if (draft === null) return <Line>This order can no longer be booked.</Line>;
  if (!draft?.payload) {
    const problem = error?.message || draft?.error || 'Could not prepare the booking.';
    return <ErrorState title="Could not prepare the booking" message={problem} onRetry={retry} />;
  }
  const { payload } = draft;
  const Form = isLabelSale(draft, courier) ? LabelForm : BookingForm;
  return <Form context={context} courier={courier} draft={{ ...draft, payload }} {...form} />;
}

function BookOrder(context: OrderContext) {
  const { order } = context;
  const couriers = order.couriers ?? [];
  const own = order.draft?.courier;
  const [chosen, setChosen] = useState(own);
  const [corrections, setCorrections] = useState<Corrections>({});
  const courier = couriers.find(({ id }) => id === chosen) ?? couriers[0];
  if (!courier) return <Line>Connect a courier on the web dashboard to book parcels.</Line>;

  return (
    <>
      <WarningsSection flags={order.flags} />
      <RiskSection risk={order.risk} />
      {couriers.some(({ id }) => id === own) ? null : (
        <Line tone="warning">
          {"The store's own courier for this order is not known. Check the one below."}
        </Line>
      )}
      <CourierPicker
        couriers={couriers}
        chosen={courier.id}
        recommendation={order.draft?.recommendation}
        onChoose={setChosen}
      />
      <CourierDraft
        key={courier.id}
        context={context}
        courier={courier}
        corrections={corrections}
        onCorrect={setCorrections}
      />
    </>
  );
}

export function BookScreen() {
  return (
    <OrderView title="Book courier">
      {(context) =>
        context.order.draft ? (
          <ChangeForm context={context} form={BookOrder} restsOn={bookingFacts} />
        ) : (
          <OrderScroll context={context}>
            <Line>This order does not wait for a courier.</Line>
          </OrderScroll>
        )
      }
    </OrderView>
  );
}
