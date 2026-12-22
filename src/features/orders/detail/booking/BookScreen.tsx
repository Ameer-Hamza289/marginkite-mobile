import { useState } from 'react';

import { ErrorState, LoadingState } from '@/shared/ui';

import { ChangeForm } from '../actions/ChangeForm';
import { type OrderContext, OrderView } from '../OrderView';
import { OrderScroll } from '../OrderScroll';
import type { OrderDetail } from '../schemas';
import { Line } from '../Section';
import { RiskSection, WarningsSection } from '../StatusSections';
import { BookingForm } from './BookingForm';
import { bookableCouriers } from './couriers';
import { CourierPicker } from './CourierPicker';
import type { Courier } from './schemas';
import { useDraft } from './useDraft';

function CourierDraft({ context, courier }: { context: OrderContext; courier: Courier }) {
  const { draft, error, retry } = useDraft(context, courier.id);

  if (!draft) {
    if (error) return <ErrorState message={error.message} onRetry={retry} />;
    if (draft === null) return <Line>This order can no longer be booked.</Line>;
    return <LoadingState label={`Preparing the ${courier.name} booking`} />;
  }
  const { payload } = draft;
  if (!payload)
    return <Line tone="warning">{draft.error || 'Could not prepare the booking.'}</Line>;
  return <BookingForm context={context} courier={courier} draft={{ ...draft, payload }} />;
}

/** The courier the server would use, if the phone can book with it. */
function firstChoice(order: OrderDetail, couriers: Courier[]): string | undefined {
  const own = order.draft?.courier;
  return (couriers.find(({ id }) => id === own) ?? couriers[0])?.id;
}

function BookOrder(context: OrderContext) {
  const { order } = context;
  const couriers = bookableCouriers(order);
  const [chosen, setChosen] = useState(() => firstChoice(order, couriers));
  const courier = couriers.find(({ id }) => id === chosen);
  if (!courier) return <Line>Book this order on the web dashboard.</Line>;

  return (
    <>
      <WarningsSection flags={order.flags} />
      <RiskSection risk={order.risk} />
      <CourierPicker
        couriers={couriers}
        chosen={courier.id}
        recommendation={order.draft?.recommendation}
        onChoose={setChosen}
      />
      <CourierDraft key={courier.id} context={context} courier={courier} />
    </>
  );
}

export function BookScreen() {
  return (
    <OrderView title="Book courier">
      {(context) =>
        context.order.draft ? (
          <ChangeForm context={context} form={BookOrder} />
        ) : (
          <OrderScroll context={context}>
            <Line>This order does not wait for a courier.</Line>
          </OrderScroll>
        )
      }
    </OrderView>
  );
}
