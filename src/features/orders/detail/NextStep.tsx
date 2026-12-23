import { BottomBar, ButtonRow } from '@/shared/ui';

import { ConfirmButton } from './actions/ConfirmButton';
import { BookButton } from './booking/BookingActions';
import type { OrderContext } from './OrderView';

/** What an order that has not left yet waits for, always within reach of the thumb. */
export function NextStep({ context }: { context: OrderContext }) {
  const { stage } = context.order;
  if (stage === 'to_book') {
    return (
      <BottomBar>
        <BookButton context={context} />
      </BottomBar>
    );
  }
  if (stage !== 'to_confirm') return null;
  return (
    <BottomBar>
      <ButtonRow>
        <BookButton context={context} />
        <ConfirmButton context={context} />
      </ButtonRow>
    </BottomBar>
  );
}
