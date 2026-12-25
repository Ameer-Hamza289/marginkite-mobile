import type { OrderContext } from '../OrderView';
import { ChangeButton } from './ChangeButton';
import { confirmOrder, undoConfirmation } from './changes';

/** The order's next step while it waits for the customer's word. */
export function ConfirmButton({ context }: { context: OrderContext }) {
  const { order } = context;
  if (order.stage !== 'to_confirm') return null;
  return (
    <ChangeButton
      label="Confirm order"
      variant="primary"
      felt
      context={context}
      change={confirmOrder(order)}
    />
  );
}

/** The way back, apart from the next step so that it is not pressed instead. */
export function UndoConfirmationButton({ context }: { context: OrderContext }) {
  const { order } = context;
  if (order.stage !== 'to_book' || !order.confirmed) return null;
  return (
    <ChangeButton
      label="Undo confirmation"
      variant="quiet"
      context={context}
      change={undoConfirmation(order)}
    />
  );
}
