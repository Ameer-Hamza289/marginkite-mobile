import { useNavigation, useRouter } from 'expo-router';

import { useLeaveGuard } from '@/shared/ui';

import type { OrderContext } from '../OrderView';
import type { Change } from './changes';
import { leaving } from './leaving';
import { useOrderChange } from './useOrderChange';

/**
 * Makes a change from a form, then returns to the order, which says what became of it. The form stays
 * open, with what was typed, only when nothing happened. Null when the person said no. Until then,
 * leaving asks first when something on the form was changed, or while the change is under way.
 */
export function useSubmit(context: OrderContext, isChanged: boolean) {
  const router = useRouter();
  const navigation = useNavigation();
  const { make, busy, isBusy, disabled } = useOrderChange(context);
  const leave = useLeaveGuard({ filledIn: isChanged, busy, isBusy }, leaving);

  const submit = async (change: Change) => {
    const outcome = await make(change);
    if (!outcome || outcome.result === 'not-done') return outcome;
    // The person may have gone elsewhere while it ran.
    if (navigation.isFocused())
      leave(() => router.dismissTo({ pathname: '/order/[id]', params: { id: context.id } }));
    return outcome;
  };

  return { submit, busy, disabled };
}
