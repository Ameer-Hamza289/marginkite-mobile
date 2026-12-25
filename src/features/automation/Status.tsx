import { useQueryClient } from '@tanstack/react-query';

import { useToken } from '@/features/auth';
import { type Page, savingProblem } from '@/features/business';
import { useOneAtATime } from '@/shared/api';
import { momentIn } from '@/shared/format';
import { Button, Card, ErrorText, FigureRow, type Question, questions, Text } from '@/shared/ui';

import { ACTIVITY, type Automation, AUTOMATION, checkNow, type Settings } from './api';
import { isOn, outcomeText, untilText } from './words';

/** Checking books real parcels, so it says what will happen. */
function questionBeforeChecking(settings: Settings): Question {
  const { autoBook, autoFulfillExternal, confirmTag, notifyCustomer } = settings;
  const told = notifyCustomer ? ' Their customers are told.' : '';
  const effects = [
    autoBook
      ? `Orders tagged ${confirmTag} that have no parcel yet are booked with the courier and fulfilled in Shopify.${told}`
      : '',
    autoFulfillExternal
      ? 'Orders booked in the app of a courier are fulfilled with their tracking number.'
      : '',
  ];
  return {
    title: 'Check the orders now?',
    text: effects.filter(Boolean).join(' '),
    yes: 'Check now',
  };
}

const CHANGED = [AUTOMATION, ACTIVITY, 'orders', 'order', 'dashboard', 'task-counts', 'supplies'];

function useCheck(storeId: string) {
  const token = useToken();
  const queryClient = useQueryClient();
  return useOneAtATime(async () => {
    try {
      return await checkNow(token);
    } finally {
      // Also after a failure: the server goes on with it by itself.
      for (const read of CHANGED) {
        void queryClient.invalidateQueries({ queryKey: [read, storeId] });
      }
    }
  });
}

function CheckNow({ data, store, isOutdated }: Page<Automation>) {
  const check = useCheck(store.id);
  const ask = async () => {
    if (await questions.ask(questionBeforeChecking(data.settings))) check.run(undefined);
  };
  return (
    <>
      {check.data === null ? (
        <Text accessibilityLiveRegion="polite">
          Nothing was checked. Connect Shopify and a courier first.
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
        disabled={isOutdated || data.running}
        onPress={() => void ask()}
      />
    </>
  );
}

/** Whether the service is at work, and what it did last. */
export function Status(page: Page<Automation>) {
  const { settings, running, nextRun, lastRun, lastSummary } = page.data;
  const now = new Date();
  const next = nextRun ? untilText(nextRun, now.getTime()) : 'Within a minute or two';
  if (!isOn(settings)) {
    return (
      <Card tone="ink" title="Nothing is switched on">
        <Text color="textMuted">
          MarginKite can book confirmed orders and fulfil them for you. Switch it on below.
        </Text>
      </Card>
    );
  }
  return (
    <Card
      tone="ink"
      title={settings.autoBook ? 'Confirmed orders are booked' : 'Watching couriers'}
    >
      <FigureRow label="Next check" value={running ? 'Running now' : next} />
      <FigureRow
        label="Last check"
        value={lastRun ? momentIn(page.store.timezone, new Date(lastRun), now) : 'Not yet'}
      />
      {lastSummary ? <FigureRow label="Result" value={outcomeText(lastSummary)} /> : null}
      <CheckNow {...page} />
    </Card>
  );
}
