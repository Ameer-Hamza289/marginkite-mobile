import { useQueryClient } from '@tanstack/react-query';
import { type Href, useNavigation, useRouter } from 'expo-router';

import { useToken } from '@/features/auth';
import { useOneAtATime } from '@/shared/api';

import { savingProblem } from './savingProblem';

type Options<Input> = {
  storeId: string;
  change: (token: string, input: Input) => Promise<unknown>;
  /** The names of the reads that the change makes old. */
  stale: string[];
  /** Where it leads once done. */
  next: Href;
  /** What to do when it may have been saved all the same. */
  ifUnclear?: string;
};

/** Makes a change from a form, renews what it touched, and goes on to the page that shows the result. */
export function useStoreChange<Input>(options: Options<Input>) {
  const { storeId, change, stale, next, ifUnclear } = options;
  const token = useToken();
  const queryClient = useQueryClient();
  const router = useRouter();
  const navigation = useNavigation();

  const renew = () =>
    Promise.all(stale.map((name) => queryClient.invalidateQueries({ queryKey: [name, storeId] })));
  const saving = useOneAtATime(async (input: Input) => {
    try {
      await change(token, input);
    } finally {
      // Also after a failure: it may have been saved all the same.
      await renew();
    }
    // The person may have gone elsewhere meanwhile.
    if (navigation.isFocused()) router.dismissTo(next);
  });
  return {
    run: saving.run,
    isPending: saving.isPending,
    problem: savingProblem(saving.error, ifUnclear),
  };
}
