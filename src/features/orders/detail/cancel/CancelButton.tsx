import { useRouter } from 'expo-router';

import { Button } from '@/shared/ui';

import { isBeforeTheDoor } from '../figures';
import type { OrderContext } from '../OrderView';

/** Offered until the parcel has ended. After that it is a refund, which is done in Shopify. */
export function CancelButton({ context }: { context: OrderContext }) {
  const router = useRouter();
  const { id, order } = context;
  if (!isBeforeTheDoor(order.stage)) return null;
  return (
    <Button
      label="Cancel order"
      variant="secondary"
      onPress={() => router.push({ pathname: '/order/[id]/cancel', params: { id } })}
    />
  );
}
