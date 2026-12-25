import { useQueryClient } from '@tanstack/react-query';

import { useToken } from '@/features/auth';
import { type Page, savingProblem } from '@/features/business';
import { apiError, useOneAtATime } from '@/shared/api';
import { Button, ErrorText, FigureRow, type Question, questions, Text } from '@/shared/ui';

import { ACTIVITY, type Automation, AUTOMATION, checkNow, type Settings } from './api';
import { type Couriers, effectsOf } from './effects';
import { askedNow, automationNow } from './readFirst';
import { useCouriers } from './useCouriers';
import { isOn, outcomeText } from './words';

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

const checkQuestion = (settings: Settings, couriers: Couriers): Question => ({
  title: 'Check the orders now?',
  text: effectsOf(settings, couriers),
  yes: 'Check now',
});

/** Reads the settings again, asks with what they are now, and has the orders checked. Null when not asked. */
function useCheck({ data, store, readNow }: Page<Automation>) {
  const token = useToken();
  const queryClient = useQueryClient();
  const couriers = useCouriers();
  return useOneAtATime(async () => {
    const now = await automationNow(readNow, 'Nothing was started');
    if (!isOn(now.settings))
      throw apiError('refused', 'It was switched off meanwhile, so nothing was started.');
    const shown = checkQuestion(data.settings, couriers);
    if (!(await questions.ask(askedNow(shown, checkQuestion(now.settings, couriers))))) return null;
    try {
      const reply = await checkNow(token);
      // While another check is going on, the server answers with the one before it, or with nothing.
      const isThisOne = reply?.trigger === 'manual' && reply.at !== now.lastRun;
      return { mine: isThisOne ? reply : null };
    } finally {
      // Also after a failure: the server goes on with it by itself.
      for (const read of CHANGED) {
        void queryClient.invalidateQueries({ queryKey: [read, store.id] });
      }
    }
  });
}

/** Has the orders checked right away. This books real parcels, so it says what will happen. */
export function CheckNow(page: Page<Automation>) {
  const { data, isOutdated, isReading } = page;
  const { running, lastSummary } = data;
  const check = useCheck(page);
  const mine = check.data?.mine;
  const isSkipped = Boolean(check.data && !mine);
  // An order that came in meanwhile gets a check of its own, which takes the place of this one above.
  const isReplaced = Boolean(mine && lastSummary && mine.at < lastSummary.at);
  return (
    <>
      {mine && isReplaced ? <FigureRow label="Your check" value={outcomeText(mine)} /> : null}
      {isSkipped ? (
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
        onPress={() => check.run(undefined)}
      />
    </>
  );
}
