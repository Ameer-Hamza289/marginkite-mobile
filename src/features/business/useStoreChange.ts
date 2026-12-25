import { type Query, useQueryClient } from '@tanstack/react-query';
import { type Href, useNavigation, useRouter } from 'expo-router';

import { useSameStore, useToken } from '@/features/auth';
import { useOneAtATime } from '@/shared/api';
import { useLeaveGuard } from '@/shared/ui';

import { savingProblem } from './savingProblem';

type Options<Input, Result> = {
  storeId: string;
  change: (token: string, input: Input) => Promise<Result>;
  /** The names of the reads that the change makes old. */
  stale: string[];
  /** It is about the store itself, such as its currency, which everything on the phone is shown with. */
  renewsStore?: boolean;
  /** Where it leads once done. */
  next: Href;
  /** What to do when it may have been saved all the same. */
  ifUnclear?: string;
  /** Something was typed that would be lost. */
  isFilledIn?: boolean;
  /** Once it is saved, on the page that is still open. `stay` keeps it open, such as for a change that waits. */
  afterSaved?: (result: Result) => 'stay' | 'go';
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
export function useStoreChange<Input, Result = unknown>(options: Options<Input, Result>) {
  const { storeId, change, stale, renewsStore, next, ifUnclear, isFilledIn = false } = options;
  const token = useToken();
  const queryClient = useQueryClient();
  const sameStore = useSameStore(storeId);
  const router = useRouter();
  const navigation = useNavigation();

  const renew = async () => {
    const reads = stale.map((name) => [name, storeId]);
    if (renewsStore) reads.push(['me']);
    const renewed = reads.map((queryKey) => queryClient.invalidateQueries({ queryKey }));
    // Not waited for: the figures of a whole store can take long.
    if (renewsStore) {
      const names = reads.map(([name]) => name);
      const isLeft = ({ queryKey }: Query) => !names.includes(String(queryKey[0]));
      void queryClient.invalidateQueries({ predicate: isLeft });
    }
    await Promise.all(renewed);
  };
  const saving = useOneAtATime(async (input: Input) => {
    await sameStore();
    let result: Result;
    try {
      result = await change(token, input);
    } catch (error) {
      // It may have been saved all the same, which only the page read again can show.
      await renew();
      throw error;
    }
    // The next page shows what it has while the rest is read again.
    void renew();
    return result;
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
    run: (input: Input) =>
      saving.run(input, (result) => {
        if (options.afterSaved?.(result) !== 'stay') goOn();
      }),
    /** Goes on as after a save, for a change that the page, read again, shows was made already. */
    goOn,
    isPending: saving.isPending,
    problem: savingProblem(saving.error, ifUnclear),
  };
}
