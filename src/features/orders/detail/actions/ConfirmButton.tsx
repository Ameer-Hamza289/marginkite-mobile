import type { OrderContext } from '../OrderView';
import { ChangeButton } from './ChangeButton';
import { confirmOrder, undoConfirmation } from './changes';

/** The order's next step while it waits for the customer's word, or the way back from it. */
export function ConfirmButton({ context }: { context: OrderContext }) {
  const { order } = context;
  if (order.stage === 'to_confirm') {
    return (
      <ChangeButton
        label="Confirm order"
        variant="primary"
        context={context}
        change={confirmOrder(order)}
      />
    );
  }
  if (order.stage !== 'to_book' || !order.confirmed) return null;
  return (
    <ChangeButton label="Undo confirmation" context={context} change={undoConfirmation(order)} />
  );
}
