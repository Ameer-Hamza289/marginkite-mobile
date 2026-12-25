import { useNavigation, useRouter } from 'expo-router';

import type { OrderContext } from '../OrderView';
import type { Change } from './changes';
import { useOrderChange } from './useOrderChange';

/**
 * Makes a change from a form, then returns to the order, which says what became of it. The form stays
 * open, with what was typed, only when nothing happened. Null when the person said no.
 */
export function useSubmit(context: OrderContext) {
  const router = useRouter();
  const navigation = useNavigation();
  const { make, busy, disabled } = useOrderChange(context);

  const submit = async (change: Change) => {
    const outcome = await make(change);
    if (!outcome || outcome.result === 'not-done') return outcome;
    // The person may have gone elsewhere while it ran.
    if (navigation.isFocused())
      router.dismissTo({ pathname: '/order/[id]', params: { id: context.id } });
    return outcome;
  };

  return { submit, busy, disabled };
}
