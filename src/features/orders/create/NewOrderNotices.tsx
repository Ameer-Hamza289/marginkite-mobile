import { useQueryClient } from '@tanstack/react-query';

import { check } from '../detail/actions/outcome';
import { OutcomeNotice } from '../detail/actions/OutcomeNotice';
import { useLastOutcome } from '../detail/actions/useOutcome';
import type { Store } from './store';
import { aboutUnfinished, unfinishedOrders, useUnfinished } from './unfinished';
import { REFUSED, useIsCreating } from './useCreateOrder';

/** What became of orders that cannot tell it themselves, as they do not exist or may not. */
export function NewOrderNotices({ store }: { store: Store }) {
  const queryClient = useQueryClient();
  const refused = useLastOutcome(store.id, REFUSED);
  const unfinished = useUnfinished(store.id);
  // The one that is being sent is among them until its answer comes.
  const isCreating = useIsCreating(store.id);

  return (
    <>
      {refused.outcome ? (
        <OutcomeNotice outcome={refused.outcome} onDismiss={refused.dismiss} />
      ) : null}
      {(isCreating ? [] : unfinished).map((one) => (
        <OutcomeNotice
          key={one.id}
          outcome={check(aboutUnfinished(one, store.timezone))}
          onDismiss={() => void unfinishedOrders(queryClient, store.id).forget(one.id)}
        />
      ))}
    </>
  );
}
