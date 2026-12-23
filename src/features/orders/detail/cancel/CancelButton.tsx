import { useRouter } from 'expo-router';

import { Button } from '@/shared/ui';

import type { OrderContext } from '../OrderView';
import { canCancel } from './parcels';

export function CancelButton({ context }: { context: OrderContext }) {
  const router = useRouter();
  const { id, order } = context;
  if (!canCancel(order)) return null;
  return (
    <Button
      label="Cancel order"
      variant="quietDanger"
      onPress={() => router.push({ pathname: '/order/[id]/cancel', params: { id } })}
    />
  );
}
