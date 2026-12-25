import { useQueryClient } from '@tanstack/react-query';
import { type Href, useNavigation, useRouter } from 'expo-router';

import { useToken } from '@/features/auth';
import { useOneAtATime } from '@/shared/api';
import { useLeaveGuard } from '@/shared/ui';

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
  /** Something was typed that would be lost. */
  isFilledIn?: boolean;
};

const leaving = {
  discard: {
    title: 'Discard what you typed?',
    text: 'It has not been saved yet.',
    yes: 'Discard',
    no: 'Keep it',
    destructive: true,
  },
  leaveIt: {
    title: 'Leave while it is being saved?',
    text: 'It goes on without this page, and nobody will tell you if it fails. Look at the result before you do it again.',
    yes: 'Leave',
    no: 'Stay',
  },
};

/** Makes a change from a form, renews what it touched, and goes on to the page that shows the result. */
export function useStoreChange<Input>(options: Options<Input>) {
  const { storeId, change, stale, next, ifUnclear, isFilledIn = false } = options;
  const token = useToken();
  const queryClient = useQueryClient();
  const router = useRouter();
  const navigation = useNavigation();

  const renew = () =>
    Promise.all(stale.map((name) => queryClient.invalidateQueries({ queryKey: [name, storeId] })));
  const saving = useOneAtATime(async (input: Input) => {
    try {
      await change(token, input);
    } catch (error) {
      // It may have been saved all the same, which only the page read again can show.
      await renew();
      throw error;
    }
    // The next page shows what it has while the rest is read again.
    void renew();
  });
  const leave = useLeaveGuard(
    { filledIn: isFilledIn, busy: saving.isPending, isBusy: saving.isBusy },
    leaving,
  );
  const goOn = () => {
    // The person may have gone elsewhere meanwhile.
    if (navigation.isFocused()) leave(() => router.dismissTo(next));
  };
  return {
    run: (input: Input) => saving.run(input, goOn),
    /** Goes on as after a save, for a change that the page, read again, shows was made already. */
    goOn,
    isPending: saving.isPending,
    problem: savingProblem(saving.error, ifUnclear),
  };
}
