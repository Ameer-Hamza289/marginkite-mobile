import { useRouter } from 'expo-router';

import { Button } from '@/shared/ui';

import { ChangeButton } from '../actions/ChangeButton';
import { countParcels, extraParcels } from '../cancel/parcels';
import type { OrderContext } from '../OrderView';
import { Line } from '../Section';
import { markFulfilled } from './changes';
import { hasToChoose, isNotShipped } from './trackingNumber';

type Props = { context: OrderContext };

function useTrackingNumberForm(id: string) {
  const router = useRouter();
  return () => router.push({ pathname: '/order/[id]/tracking-number', params: { id } });
}

/** For an order that was sent with a courier MarginKite does not book. */
function ShippedAnotherWay({ context }: Props) {
  const openForm = useTrackingNumberForm(context.id);
  return <Button label="Shipped another way" variant="quiet" onPress={openForm} />;
}

/** Finishes an order whose parcel is booked but which Shopify does not know is on its way. */
function FinishBooked({ context }: Props) {
  const { order, id } = context;
  const openForm = useTrackingNumberForm(id);

  if (hasToChoose(order)) {
    const cancelFirst = extraParcels(order).length
      ? ' Cancel the extra one first, if you can.'
      : '';
    const parcels = `This order has ${countParcels(order)} parcels.${cancelFirst}`;
    return (
      <>
        <Line tone="warning">{parcels}</Line>
        <Button label="Choose the parcel" variant="secondary" onPress={openForm} />
      </>
    );
  }
  return (
    <>
      <Line tone="warning">Shopify does not show this order as fulfilled yet.</Line>
      {order.tracking ? (
        <ChangeButton
          label="Mark fulfilled"
          variant="primary"
          context={context}
          change={markFulfilled(order)}
        />
      ) : (
        <Button label="Add tracking number" onPress={openForm} />
      )}
    </>
  );
}

/** How Shopify gets to know that this order is on its way, when it does not yet. */
export function FulfilActions({ context }: Props) {
  if (isNotShipped(context.order)) return <ShippedAnotherWay context={context} />;
  if (context.order.stage === 'to_fulfill') return <FinishBooked context={context} />;
  return null;
}
