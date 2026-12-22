import { type ComponentType, useState } from 'react';

import { Button } from '@/shared/ui';

import { OrderScroll } from '../OrderScroll';
import type { OrderContext } from '../OrderView';
import { Line, Section } from '../Section';
import { useIsChanging } from './useOrderChange';
import { type Facts, whatChanged } from './whatChanged';

type Props = { context: OrderContext; form: ComponentType<OrderContext>; restsOn?: Facts };

/**
 * Holds a form to the order it was filled from. The order is read again whenever the app or the form
 * opens; without this, a form could carry old values into an order that has moved on.
 */
export function ChangeForm({ context, form: Form, restsOn }: Props) {
  const [seen, setSeen] = useState(context.order);
  const [round, setRound] = useState(0);
  const changing = useIsChanging(context.storeId, context.id);
  // While a change runs, the difference is the change itself.
  const changes = changing ? [] : whatChanged(seen, context.order, restsOn);

  const startAgain = () => {
    setSeen(context.order);
    setRound(round + 1);
  };

  return (
    <OrderScroll context={context}>
      {changes.length ? (
        <Section title="This order changed">
          <Line tone="warning">{`Different now: ${changes.join(', ')}.`}</Line>
          <Button label="Start again with the latest" variant="secondary" onPress={startAgain} />
        </Section>
      ) : null}
      <Form key={round} {...context} order={seen} ready={context.ready && changes.length === 0} />
    </OrderScroll>
  );
}
