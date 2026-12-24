import { useState } from 'react';

import { ErrorState, LoadingState } from '@/shared/ui';

import { ChangeForm } from '../actions/ChangeForm';
import { OrderScroll } from '../OrderScroll';
import { type OrderContext, OrderView } from '../OrderView';
import type { OrderDetail } from '../schemas';
import { Line } from '../Section';
import { RiskSection, WarningsSection } from '../StatusSections';
import { BookingForm, type Corrections } from './BookingForm';
import { CourierPicker } from './CourierPicker';
import { bookingFacts } from './changes';
import { bookableCouriers } from './couriers';
import type { Courier } from './schemas';
import { useDraft } from './useDraft';

type DraftProps = {
  context: OrderContext;
  courier: Courier;
  corrections: Corrections;
  onCorrect: (corrections: Corrections) => void;
};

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
  return (
    <BookingForm context={context} courier={courier} draft={{ ...draft, payload }} {...form} />
  );
}

/** Says so when the phone cannot start from the store's own choice of courier. */
function aboutStoresChoice(order: OrderDetail, couriers: Courier[]): string | null {
  const own = order.draft?.courier;
  if (couriers.some(({ id }) => id === own)) return null;
  const name = order.couriers?.find(({ id }) => id === own)?.name;
  return name
    ? `The store would book this with ${name}, which is done on the web dashboard.`
    : "The store's own courier for this order is not known. Check the one below.";
}

function BookOrder(context: OrderContext) {
  const { order } = context;
  const couriers = bookableCouriers(order);
  const [chosen, setChosen] = useState(order.draft?.courier);
  const [corrections, setCorrections] = useState<Corrections>({});
  const courier = couriers.find(({ id }) => id === chosen) ?? couriers[0];
  if (!courier) return <Line>Book this order on the web dashboard.</Line>;
  const storesChoice = aboutStoresChoice(order, couriers);

  return (
    <>
      <WarningsSection flags={order.flags} />
      <RiskSection risk={order.risk} />
      {storesChoice ? <Line tone="warning">{storesChoice}</Line> : null}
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
