import { useRouter } from 'expo-router';

import { Button } from '@/shared/ui';

import type { OrderContext } from '../OrderView';
import { Line } from '../Section';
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
