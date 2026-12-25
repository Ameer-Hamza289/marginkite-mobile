import { useQueryClient } from '@tanstack/react-query';

import { useToken } from '@/features/auth';
import { type Page, savingProblem } from '@/features/business';
import { useOneAtATime } from '@/shared/api';
import { Button, ErrorText, FigureRow, questions, Text } from '@/shared/ui';

import { ACTIVITY, type Automation, AUTOMATION, checkNow } from './api';
import { effectsOf } from './effects';
import { useCouriers } from './useCouriers';
import { outcomeText } from './words';

const CHANGED = [
  AUTOMATION,
  ACTIVITY,
  'orders',
  'order',
  'dashboard',
  'task-counts',
  'supplies',
  'pickup',
];

function useCheck(storeId: string) {
  const token = useToken();
  const queryClient = useQueryClient();
  return useOneAtATime(async (lastKnown: string | null) => {
    try {
      const reply = await checkNow(token);
      // While another check is going on, the server answers with the one before it, or with nothing.
      const isThisOne = reply?.trigger === 'manual' && reply.at !== lastKnown;
      return { mine: isThisOne ? reply : null };
    } finally {
      // Also after a failure: the server goes on with it by itself.
      for (const read of CHANGED) {
        void queryClient.invalidateQueries({ queryKey: [read, storeId] });
      }
    }
  });
}

/** Has the orders checked right away. This books real parcels, so it says what will happen. */
export function CheckNow({ data, store, isOutdated, isReading }: Page<Automation>) {
  const { settings, running, lastRun, lastSummary } = data;
  const check = useCheck(store.id);
  const couriers = useCouriers();
  const ask = async () => {
    const isSure = await questions.ask({
      title: 'Check the orders now?',
      text: effectsOf(settings, couriers),
      yes: 'Check now',
    });
    if (isSure) check.run(lastRun);
  };
  const mine = check.data?.mine;
  // An order that came in meanwhile gets a check of its own, which takes the place of this one above.
  const isReplaced = Boolean(mine && lastSummary && mine.at < lastSummary.at);
  return (
    <>
      {mine && isReplaced ? <FigureRow label="Your check" value={outcomeText(mine)} /> : null}
      {check.data && !mine ? (
        <Text accessibilityLiveRegion="polite">
          Another check was already going on, so yours was not started. Its result shows here.
        </Text>
      ) : null}
      <ErrorText
        message={savingProblem(
          check.error,
          'The check may still be going on. Pull down for its result.',
        )}
      />
      <Button
        label="Check now"
        variant="secondary"
        loading={check.isPending}
        disabled={isOutdated || isReading || running}
        onPress={() => void ask()}
      />
    </>
  );
}
