import { useRouter } from 'expo-router';

import { Button } from '@/shared/ui';

import type { OrderContext } from '../OrderView';
import { Line } from '../Section';
import { ChangeButton } from './ChangeButton';
import { acceptAddress } from './changes';

/** What is wrong with the address and how to put it right. The server checks it until booking. */
export function AddressActions({ context }: { context: OrderContext }) {
  const router = useRouter();
  const { id, order } = context;
  if (!order.address) return null;

  const change = () => router.push({ pathname: '/order/[id]/address', params: { id } });
  return (
    <>
      {order.address.ok ? null : (
        <>
          {order.address.reasons.map((reason) => (
            <Line key={reason} tone="warning">
              {reason}
            </Line>
          ))}
          <ChangeButton label="Address is fine" context={context} change={acceptAddress(order)} />
        </>
      )}
      <Button label="Change address" variant="secondary" onPress={change} />
    </>
  );
}
