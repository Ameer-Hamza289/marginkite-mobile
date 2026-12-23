import { useRouter } from 'expo-router';

import { Button } from '@/shared/ui';

import { ChangeButton } from '../actions/ChangeButton';
import { extraParcels } from '../cancel/parcels';
import type { OrderContext } from '../OrderView';
import { Line } from '../Section';
import { markFulfilled } from './changes';
import { bookableCouriers } from './couriers';

/** Opens the booking of an order that waits for a parcel. */
export function BookButton({ context }: { context: OrderContext }) {
  const router = useRouter();
  const { id, order } = context;
  if (order.stage !== 'to_confirm' && order.stage !== 'to_book') return null;

  if (!order.couriers?.length) {
    return <Line tone="muted">Connect a courier on the web dashboard to book parcels.</Line>;
  }
  if (!bookableCouriers(order).length) {
    return <Line tone="muted">Book this order on the web dashboard, where labels are bought.</Line>;
  }
  return (
    <Button
      label="Book courier"
      // Before that, the next step is to hear from the customer.
      variant={order.stage === 'to_book' ? 'primary' : 'secondary'}
      onPress={() => router.push({ pathname: '/order/[id]/book', params: { id } })}
    />
  );
}

/** Finishes an order whose parcel is booked but which Shopify does not know is on its way. */
export function FulfilAction({ context }: { context: OrderContext }) {
  const { order } = context;
  if (order.stage !== 'to_fulfill') return null;

  const active = (order.pxAll ?? []).filter(({ group }) => group !== 'cancelled').length;
  if (active > 1) {
    const next = extraParcels(order).length
      ? 'Cancel the extra one first, at the top of this page.'
      : 'Mark it fulfilled on the web dashboard, with the tracking number of the right one.';
    return <Line tone="warning">{`This order has ${active} parcels. ${next}`}</Line>;
  }
  if (!order.tracking) {
    return (
      <Line tone="warning">
        Shopify does not show this order as fulfilled. Add its tracking number on the web dashboard.
      </Line>
    );
  }
  return (
    <>
      <Line tone="warning">Shopify does not show this order as fulfilled yet.</Line>
      <ChangeButton
        label="Mark fulfilled"
        variant="primary"
        context={context}
        change={markFulfilled(order)}
      />
    </>
  );
}
